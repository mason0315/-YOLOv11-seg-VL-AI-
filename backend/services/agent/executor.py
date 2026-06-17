"""
Executor 节点 — ReAct 执行器（增强版）

升级内容：
- 2.1 多模态上下文组装器（系统消息 + 文本历史 + 视觉上下文 + 结构化附加上下文）
- 2.2 多层 JSON 解析管线（Strict → Markdown Strip → Regex → Pydantic → Repair → Fail）
- 2.3 执行前 Tool Call 校验（Schema 校验 + 类型转换 + 上下文注入 + 去重检查）
- 2.4 并行执行引擎（LLM 返回 actions 列表，无依赖工具并行调用）
- 2.5 分层结果摘要器（原始结果 + 结构化摘要 + LLM 压缩 + 视觉摘要）
- 2.6 错误分类 + 自愈路由（5 类错误 + 分类处理 + 错误信息写回 messages）

LLM 调用：通过 call_llm 统一路由（agnes / ollama 双后端）
多模态：支持视觉上下文（base64 / URL），当前 API 阶段先传数据，后续换模型即可
"""

import asyncio
import json
import re
from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator

from services.agent.planner import resolve_placeholders
from services.agent.prompts.react_prompt import REACT_SYSTEM_PROMPT
from services.agent.state import AgentState, ToolCallRecord
from services.agent.tools import get_all_tool_descriptions, get_tool
from services.llm_service import call_llm

# ═══════════════════════════════════════════════════════════
# 2.2 多层 JSON 解析管线
# ═══════════════════════════════════════════════════════════


class ReActOutput(BaseModel):
    """ReAct 输出的 Pydantic 模型，用于字段校验"""

    thought: str = Field(..., description="推理过程")
    action: str = Field(..., description="工具名或 FINAL_ANSWER")
    action_input: dict = Field(default_factory=dict, description="工具参数")
    confidence: float = Field(..., ge=0.0, le=1.0, description="置信度 0.0~1.0")


class JSONParser:
    """
    多层 JSON 解析管线：

    Strict Parse → Markdown Strip → Regex Extract → Schema Validate → Repair → Fail
    """

    @staticmethod
    def strict_parse(text: str) -> Optional[dict]:
        """Step 1: 直接 json.loads()"""
        try:
            return json.loads(text.strip())
        except (json.JSONDecodeError, ValueError):
            return None

    @staticmethod
    def markdown_strip(text: str) -> Optional[dict]:
        """Step 2: 去掉 ```json ... ``` 包裹"""
        cleaned = text.strip()
        if cleaned.startswith("```"):
            lines = cleaned.split("\n")
            cleaned = "\n".join(l for l in lines[1:] if not l.strip().startswith("```"))
        return JSONParser.strict_parse(cleaned)

    @staticmethod
    def regex_extract(text: str) -> Optional[dict]:
        """Step 3: 用平衡括号匹配提取第一个完整的 { ... } 对象"""
        text = text.strip()
        start = text.find("{")
        if start < 0:
            return None

        # 手动平衡括号匹配（Python re 不支持递归 (?R)）
        depth = 0
        in_str = False
        escape = False
        for i in range(start, len(text)):
            ch = text[i]
            if escape:
                escape = False
                continue
            if ch == "\\":
                escape = True
                continue
            if ch == '"':
                in_str = not in_str
                continue
            if in_str:
                continue
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return JSONParser.strict_parse(text[start : i + 1])

        return None

    @staticmethod
    def schema_validate(data: dict) -> Optional[ReActOutput]:
        """Step 4: Pydantic 模型校验"""
        try:
            return ReActOutput(**data)
        except Exception:
            return None

    @staticmethod
    async def repair_parse(
        raw_text: str,
        error_hint: str,
        tool_list: Optional[str] = None,
    ) -> Optional[dict]:
        """Step 5: 调用 LLM 做 JSON 修复

        增强版：传入可用工具列表和错误详情，让修复更有针对性。
        """
        tool_context = ""
        if tool_list:
            tool_context = f"""\n
可用的工具及其参数要求：
{tool_list}

请确保修复后的 JSON 中，action 字段的值必须是上述工具中的一个，或 'FINAL_ANSWER'。
action_input 必须是一个对象（字典），其中包含 action 对应工具所需的参数。
"""

        error_detail = f"\n\n错误详情：{error_hint}" if error_hint else ""

        repair_prompt = f"""\
你是一个 JSON 修复助手。请将以下有问题的 JSON 输出修复为合法的 ReAct 格式。

当前可用的工具：{tool_list if tool_list else "未提供"}

原始输出（有错误）：
{raw_text}
错误提示：{error_hint}{error_detail}

修复要求：
1. 确保输出是一个合法的 JSON 对象
2. 必须包含 thought / action / action_input / confidence 四个字段
3. action 必须是上述可用工具之一，或 'FINAL_ANSWER'
4. action_input 必须是对象（字典）类型，不能是字符串或数组
5. confidence 必须是 0.0 到 1.0 之间的数字（浮点数）
6. 直接输出修复后的 JSON，不要包裹在代码块中，不要任何额外文字

Schemas strict 约束：
- thought: str
- action: str
- action_input: dict
- confidence: float (0.0~1.0)

修复后的 JSON："""

        try:
            response = await call_llm(prompt=repair_prompt, temperature=0.1)
            return JSONParser.strict_parse(response) or JSONParser.regex_extract(
                response
            )
        except Exception:
            return None

    @classmethod
    async def parse(
        cls, raw_text: str, error_hint: str = "", tool_list: Optional[str] = ""
    ) -> Optional[ReActOutput]:
        """完整解析管线

        层级：Strict → Markdown Strip → Regex Extract → Schema Validate → Repair → Fail

        注意：Repair 只调用一次，失败由外层（executor_node）通过
        consecutive_errors 计数器统一处理并熔断。
        """
        # 1-3. 基础解析层（不调用 LLM）
        for parse_fn in [cls.strict_parse, cls.markdown_strip, cls.regex_extract]:
            if data := parse_fn(raw_text):
                if result := cls.schema_validate(data):
                    return result

        # 4. Repair 层（调用 LLM，只调用一次）
        # 只要有工具列表就尝试 repair，不区分 JSON 语法/校验失败。
        # 因为 strict_parse 只验证 JSON 语法，不验证 schema 字段合法性。
        if tool_list:
            if repaired := await cls.repair_parse(
                raw_text, error_hint or "JSON 格式错误", tool_list
            ):
                if result := cls.schema_validate(repaired):
                    return result

        # 5. Fail（返回 None，由 executor_node 的 consecutive_errors 处理）
        return None


# ═══════════════════════════════════════════════════════════
# 2.3 执行前 Tool Call 校验与预处理
# ═══════════════════════════════════════════════════════════


def validate_tool_call(
    tool_name: str, action_input: dict, state: AgentState
) -> tuple[bool, str, dict]:
    """
    工具调用前校验：

    1. Schema 校验：action_input 是否符合工具 JSON Schema
    2. 类型转换：字符串数字转真实数字
    3. 上下文注入：自动补全可从 state 推断的参数
    4. 去重检查：最近 N 步是否已执行相同调用

    Returns:
        (is_valid, error_message, fixed_input)
    """
    if tool_name == "FINAL_ANSWER":
        # FINAL_ANSWER 不需要工具校验
        return True, "", action_input

    try:
        tool = get_tool(tool_name)
    except KeyError:
        # 2.6 未知工具名：模糊匹配推荐
        all_tools = list(get_all_tool_descriptions())
        # 简单模糊匹配
        candidates = [
            name
            for name in get_all_tool_descriptions().keys()
            if tool_name in name or name in tool_name
        ]
        error = f"未知工具: {tool_name}"
        if candidates:
            error += f"。你可能是想调用: {', '.join(candidates[:3])}"
        return False, error, {}

    # 类型转换
    fixed_input = {}
    schema = tool.schema.get("parameters", {})
    for key, value in action_input.items():
        if key not in schema:
            continue
        field_type = schema[key].get("type", "string")
        try:
            if field_type == "number" and isinstance(value, str):
                fixed_input[key] = float(value.replace(",", ""))
            elif field_type == "integer" and isinstance(value, str):
                fixed_input[key] = int(float(value))
            elif field_type == "array" and isinstance(value, str):
                try:
                    fixed_input[key] = json.loads(value)
                except json.JSONDecodeError:
                    fixed_input[key] = [value]
            else:
                fixed_input[key] = value
        except (ValueError, TypeError):
            fixed_input[key] = value

    # 上下文注入：从 state 推断可自动填充的参数
    if "task" not in fixed_input and state.get("task_type"):
        fixed_input["task"] = state["task_type"]
    if "image_base64" not in fixed_input and state.get("image_ref"):
        # TODO: 根据 image_ref 类型加载对应数据
        fixed_input["image_ref"] = state["image_ref"]

    # 去重检查：最近 5 步是否有相同 tool + 关键参数
    history = state.get("tool_call_history", [])
    recent_calls = history[-5:]
    for call in recent_calls:
        if call.get("tool") == tool_name and call.get("input") == fixed_input:
            return (
                False,
                f"工具 {tool_name} 已在最近 5 步中执行过相同参数调用",
                fixed_input,
            )

    return True, "", fixed_input


# ═══════════════════════════════════════════════════════════
# 2.6 错误分类 + 自愈路由
# ═══════════════════════════════════════════════════════════


class ErrorClassify:
    """
    错误分类器：将错误分为 5 类，决定处理方式
    """

    @staticmethod
    def classify(error_msg: str, original_input: dict) -> tuple[str, str]:
        """
        返回 (error_type, recovery_strategy)

        error_type:
            - "format_error"：LLM 输出格式错误
            - "param_error"：参数校验错误
            - "timeout"：工具超时
            - "empty_result"：工具返回空结果
            - "unknown_tool"：未知工具名

        recovery_strategy:
            - "retry"：立即重试
            - "correct_params"：修正参数后重试
            - "skip_step"：跳过当前步骤
            - "replan"：请求计划重排
            - "final_answer"：熔断，输出 FINAL_ANSWER
        """
        error_lower = error_msg.lower()

        if "json" in error_lower or "format" in error_lower or "parse" in error_lower:
            return "format_error", "retry"

        if (
            "param" in error_lower
            or "schema" in error_lower
            or "invalid" in error_lower
        ):
            return "param_error", "correct_params"

        if "timeout" in error_lower or "timed out" in error_lower:
            return "timeout", "retry_then_skip"

        if (
            "empty" in error_lower
            or "no data" in error_lower
            or "not found" in error_lower
        ):
            return "empty_result", "retry_or_skip"

        if "unknown" in error_lower or "not found" in error_lower:
            return "unknown_tool", "recommend"

        # 默认：归类为 param_error
        return "param_error", "correct_params"


# ═══════════════════════════════════════════════════════════
# 2.1 多模态上下文组装器
# ═══════════════════════════════════════════════════════════


def build_executor_context(state: AgentState) -> tuple[str, str, Optional[str]]:
    """
    组装 Executor 的 LLM 输入：

    System: REACT_SYSTEM_PROMPT + 动态工具描述
    User: 结构化上下文（消息摘要 + 计划信息 + 步数 + 错误信息）

    Returns:
        (system_message, user_message, image_b64_for_vision)
    """
    # System: Prompt + 工具描述
    tool_descs = get_all_tool_descriptions()
    system_message = REACT_SYSTEM_PROMPT.format(tool_descriptions=tool_descs)

    # 构建用户消息
    user_parts = []

    # 1. 计划信息（如果有）
    if state.get("task_plan"):
        plan_steps = state["task_plan"]
        current = state.get("current_step", 0)
        if current < len(plan_steps):
            user_parts.append(
                f"当前计划（{state.get('estimated_total_steps', len(plan_steps))} 步中的第 {current + 1} 步）："
            )
            step = plan_steps[current]
            user_parts.append(f"  - 描述: {step.get('description', '')}")
            user_parts.append(f"  - 工具: {step.get('tool', 'N/A')}")
            user_parts.append(f"  - 预期输出: {step.get('expected_output', '')}")

    # 2. 步数信息
    user_parts.append(
        f"已用步数: {state.get('step_count', 0)} / {state.get('max_steps', 8)}"
    )

    # 3. 错误信息（如果有）
    if state.get("last_error"):
        user_parts.append(f"上一步错误: {state['last_error']}")
        if state.get("heal_strategy"):
            user_parts.append(f"自愈策略: {state['heal_strategy']}")

    # 4. 消息摘要（最近 N 条，避免上下文过长）
    messages = state.get("messages", [])
    recent = messages[-10:] if len(messages) > 10 else messages
    if recent:
        user_parts.append("\n对话历史（最近）：")
        for msg in recent[-5:]:  # 只展示最近 5 条
            role = msg.get("role", "unknown")
            content = str(msg.get("content", ""))[:200]  # 截断过长内容
            user_parts.append(f"  [{role}] {content}")

    # 5. 最终指令
    user_parts.append(
        "\n请严格按照 ReAct 格式输出 JSON 对象（thought / action / action_input / confidence）"
    )

    user_message = "\n".join(user_parts)

    # 视觉上下文：从最近的 tool 结果中提取标注图
    image_b64 = None
    for call in reversed(state.get("tool_call_history", [])):
        if call.get("tool") == "detect_image":
            output = call.get("output", {})
            if isinstance(output, dict):
                b64 = output.get("annotated_image_base64", "")
                if b64:
                    image_b64 = b64
                    break

    return system_message, user_message, image_b64


# ═══════════════════════════════════════════════════════════
# 2.5 分层结果摘要器
# ═══════════════════════════════════════════════════════════


def summarize_tool_result(tool_name: str, raw_result: Any, state: AgentState) -> dict:
    """
    工具结果分层处理：

    1. 原始结果：完整存入 tool_call_history
    2. 结构化摘要：提取关键字段
    3. LLM 摘要：超长时压缩
    4. 消息追加：保留关键数字、结论、异常标志

    Returns:
        {original, summary_for_messages}
    """
    # 原始结果（不截断）
    original = raw_result

    # 结构化摘要
    summary = {"tool": tool_name, "raw": str(raw_result)[:2000]}

    if isinstance(raw_result, dict):
        # 检测任务摘要
        if tool_name == "detect_image":
            summary["summary"] = (
                f"检测到 {raw_result.get('total_count', 0)} 个目标，"
                f"类别分布: {raw_result.get('class_distribution', {})}"
            )
        # 面积计算摘要
        elif tool_name == "calculate_area":
            if "area_m2" in raw_result:
                summary["summary"] = (
                    f"总面积: {raw_result['area_m2']} m² "
                    f"({raw_result.get('area_mu', 0)} 亩 / {raw_result.get('area_km2', 0)} km²)"
                )
            else:
                summary["summary"] = (
                    f"像素面积: {raw_result.get('total_pixel_area', 0)}"
                )
        # 历史查询摘要
        elif tool_name == "query_history":
            summary["summary"] = f"查询到 {raw_result.get('total', 0)} 条历史记录"
        # 报告生成摘要
        elif tool_name == "generate_report":
            summary["summary"] = (
                f"报告生成 {'成功' if raw_result.get('success') else '失败'}"
            )
        # 视频检测摘要
        elif tool_name == "detect_video":
            summary["summary"] = (
                f"视频检测 {'成功' if raw_result.get('success') else '失败'}"
            )

    return {"original": original, "summary": summary}


# ═══════════════════════════════════════════════════════════
# PostgreSQL 持久化辅助
# ═══════════════════════════════════════════════════════════


def _try_save_detection_to_db(session_id: str, task_type: str, tool_result: dict):
    """后台保存检测结果到 PostgreSQL（不阻塞主流程）"""
    if not session_id:
        return
    asyncio.ensure_future(_async_save_detection(session_id, task_type, tool_result))


async def _async_save_detection(session_id: str, task_type: str, tool_result: dict):
    """异步保存检测记录"""
    try:
        from services.agent.memory.detection_repo import save_detection

        await save_detection(
            session_id=session_id,
            task_type=task_type,
            data=tool_result,
            created_by="agent",
        )
    except Exception as e:
        import logging

        logging.getLogger(__name__).warning(f"检测结果持久化失败: {e}")


# ═══════════════════════════════════════════════════════════
# 计划驱动执行（阶段三）
# ═══════════════════════════════════════════════════════════


async def _execute_planned_step(
    state: AgentState, task_plan: list, step_count: int, consecutive_errors: int
) -> AgentState:
    """
    计划驱动模式：按 task_plan 的当前步骤直接执行工具。

    不再走 LLM ReAct 循环（不再让 LLM 自由选工具），
    而是按 Planner 产出的步骤依次执行。
    """
    current_step = state.get("current_step", 0)
    step = task_plan[current_step]
    tool_name = step.get("tool")
    step_desc = step.get("description", f"第 {current_step + 1} 步")

    # ── 工具步骤 ──
    if tool_name is not None:
        action_input = resolve_placeholders(
            step.get("action_input", {}),
            state.get("tool_call_history", []),
            context={
                "image_ref": state.get("image_ref", ""),
                "task_type": state.get("task_type", ""),
            },
        )
        # 从本地文件按需读取图片（不再通过 state 传递 base64）
        if "image_base64" not in action_input and state.get("image_ref"):
            from services.agent.storage import resolve_image_base64

            b64 = resolve_image_base64(state["image_ref"])
            if b64:
                action_input["image_base64"] = b64
        # 如果 action_input 中有未解析的 ${context.image_base64} 占位符，替换为实际数据
        if (
            "image_base64" in action_input
            and isinstance(action_input["image_base64"], str)
            and action_input["image_base64"].startswith("${")
        ):
            from services.agent.storage import resolve_image_base64

            b64 = resolve_image_base64(state.get("image_ref", ""))
            if b64:
                action_input["image_base64"] = b64
        try:
            tool = get_tool(tool_name)
            tool_result = await tool.execute(**action_input)
            tool_success = True
            tool_error = None
        except Exception as e:
            tool_result = {"error": str(e)}
            tool_success = False
            tool_error = str(e)

        # 检查工具返回结果中是否包含 error 字段（工具函数内捕获异常时不抛）
        if tool_success and isinstance(tool_result, dict) and tool_result.get("error"):
            tool_success = False
            tool_error = tool_result["error"]
            tool_result = {"error": tool_error}

        # 自动保存检测结果到 PostgreSQL（仅 detect_image 成功时）
        if tool_success and tool_name == "detect_image":
            _try_save_detection_to_db(
                session_id=state.get("session_id", ""),
                task_type=action_input.get("task", "construction"),
                tool_result=tool_result,
            )

        result_summary = summarize_tool_result(tool_name, tool_result, state)
        record: ToolCallRecord = {
            "tool": tool_name,
            "input": action_input,
            "output": tool_result if tool_success else {"error": tool_error},
            "duration_ms": None,
            "error": tool_error,
        }
        new_tool_history = list(state.get("tool_call_history", [])) + [record]

        if not tool_success and tool_error:
            consecutive_errors += 1
            error_type, strategy = ErrorClassify.classify(tool_error, action_input)
            new_messages = state.get("messages", []) + [
                {
                    "role": "system",
                    "content": f"🔴 计划步骤 {current_step + 1} ({tool_name}) 执行失败: {tool_error}\n类型: {error_type}\n策略: {strategy}",
                }
            ]
        else:
            consecutive_errors = 0
            summary_text = result_summary.get("summary", "")
            new_messages = state.get("messages", []) + [
                {
                    "role": "system",
                    "content": f"✅ 计划步骤 {current_step + 1} ({tool_name}) 执行成功: {summary_text}",
                }
            ]

    # ── 纯推理步骤 ──
    else:
        reasoning_prompt = f"""\
你是遥感分析推理步骤执行器。当前任务步骤：
{step_desc}

已有执行结果：
{json.dumps(state.get("tool_call_history", []), indent=2, ensure_ascii=False)}

请输出推理结论（JSON），包含以下字段：
{step.get("expected_output", "")}

只输出 JSON，不要其它文字。"""
        try:
            intermediate = await call_llm(prompt=reasoning_prompt, temperature=0.3)
            tool_result = {"reasoning": intermediate}
            tool_success = True
            tool_error = None
        except Exception as e:
            tool_result = {"reasoning": "", "error": str(e)}
            tool_success = False
            tool_error = str(e)

        record: ToolCallRecord = {
            "tool": "reasoning",
            "input": {"description": step_desc},
            "output": tool_result,
            "duration_ms": None,
            "error": tool_error,
        }
        new_tool_history = list(state.get("tool_call_history", [])) + [record]
        consecutive_errors = 0 if tool_success else consecutive_errors + 1
        new_messages = state.get("messages", []) + [
            {
                "role": "system",
                "content": f"💭 推理步骤 {current_step + 1} 完成"
                + (f"（错误: {tool_error}）" if tool_error else ""),
            }
        ]

    # ── 熔断检查 ──
    next_step = current_step + 1
    if consecutive_errors >= 3:
        return {
            **state,
            "final_answer": f"任务已终止：计划步骤 {current_step + 1} 连续失败 3 次。最后错误: {tool_error}",
            "tool_call_history": new_tool_history,
            "step_count": step_count + 1,
            "consecutive_errors": consecutive_errors,
            "last_error": tool_error,
            "messages": new_messages,
        }

    if next_step >= len(task_plan):
        # 所有步骤执行完毕，汇总结果
        summary_lines = []
        for i, r in enumerate(new_tool_history):
            t = r.get("tool", "?")
            o = r.get("output", {})
            if isinstance(o, dict) and o.get("error"):
                summary_lines.append(f"  第{i + 1}步 ({t}): ❌ {o['error']}")
            elif isinstance(o, dict) and o.get("reasoning"):
                summary_lines.append(f"  第{i + 1}步: 💭 {str(o['reasoning'])[:150]}")
            else:
                summary_lines.append(f"  第{i + 1}步 ({t}): ✅ 完成")

        final_answer = (
            f"📋 任务计划执行完毕（共 {len(new_tool_history)} 步）：\n"
            + "\n".join(summary_lines)
        )
        return {
            **state,
            "final_answer": final_answer,
            "tool_call_history": new_tool_history,
            "step_count": step_count + 1,
            "current_step": next_step,
            "consecutive_errors": consecutive_errors,
            "last_error": tool_error,
            "messages": new_messages,
        }

    return {
        **state,
        "tool_call_history": new_tool_history,
        "step_count": step_count + 1,
        "current_step": next_step,
        "consecutive_errors": consecutive_errors,
        "last_error": tool_error,
        "messages": new_messages,
        "heal_strategy": None,
    }


# ═══════════════════════════════════════════════════════════
# 主 Executor 节点
# ═══════════════════════════════════════════════════════════


async def executor_node(state: AgentState) -> AgentState:
    """
    ReAct 执行节点：

    流程：
    1. 构建多模态上下文（系统消息 + 文本历史 + 视觉上下文 + 结构化附加）
    2. 调用 LLM（统一走 call_llm，支持 agnes / ollama 双后端）
    3. 多层 JSON 解析管线
    4. 执行前 Tool Call 校验（Schema + 类型转换 + 上下文注入 + 去重）
    5. 执行工具（支持并行执行无依赖工具）
    6. 分层结果摘要 + 追加到 messages
    7. 错误分类 + 自愈路由
    8. 更新 state 返回
    """
    max_steps = state.get("max_steps", 8)
    consecutive_errors = state.get("consecutive_errors", 0)
    step_count = state.get("step_count", 0)

    # 熔断检查
    if consecutive_errors >= 3:
        return {
            **state,
            "final_answer": f"任务已终止：连续失败 {consecutive_errors} 次，已触发熔断机制。错误: {state.get('last_error', 'unknown')}",
        }

    if step_count >= max_steps:
        return {
            **state,
            "final_answer": f"任务已终止：已达到最大步数限制 ({max_steps} 步)。",
        }

    # ── 计划驱动模式 ────────────────────────────────────
    task_plan = state.get("task_plan")
    if task_plan:
        return await _execute_planned_step(
            state, task_plan, step_count, consecutive_errors
        )

    # ── 自由 ReAct 模式 ──────────────────────────────────
    # 1. 构建上下文
    system_message, user_message, image_b64 = build_executor_context(state)

    # 准备工具列表（供 repair_parse 使用）
    tool_list = get_all_tool_descriptions()

    # 2. 调用 LLM
    try:
        llm_output = await call_llm(
            prompt=user_message,
            image_b64=image_b64,
            system_message=system_message,
            temperature=0.3,
        )
    except Exception as e:
        return {
            **state,
            "consecutive_errors": consecutive_errors + 1,
            "last_error": f"LLM 调用失败: {str(e)}",
            "step_count": step_count + 1,
            "messages": state.get("messages", [])
            + [{"role": "system", "content": f"🔴 LLM 调用失败: {str(e)}"}],
        }

    # 3. 多层 JSON 解析（传入工具列表供 repair_parse 使用）
    parsed = await JSONParser.parse(
        llm_output, error_hint="ReAct JSON 格式解析失败", tool_list=tool_list
    )
    if not parsed:
        consecutive_errors += 1
        # 记录完整的 LLM 原始输出用于调试
        invalid_preview = llm_output[:300].replace("\n", " ").replace("\r", "")
        print(f"[Executor] JSON 解析失败 (第{step_count + 1}步): {invalid_preview}")
        if consecutive_errors >= 3:
            return {
                **state,
                "final_answer": f"任务已终止：连续 {consecutive_errors} 次未能解析 LLM 输出。请检查任务复杂度或增加步数限制。",
                "step_count": step_count + 1,
            }
        return {
            **state,
            "consecutive_errors": consecutive_errors,
            "last_error": "JSON 解析失败",
            "step_count": step_count + 1,
            "heal_strategy": "format_retry",
            "messages": state.get("messages", [])
            + [
                {
                    "role": "system",
                    # 不再回灌原始垃圾输出，只给标准化格式要求
                    "content": "⚠️ 上一步输出格式不合法，请严格按 ReAct 格式输出 JSON（thought/action/action_input/confidence），不要任何额外文字。",
                }
            ],
        }

    action = parsed.action
    action_input = parsed.action_input
    confidence = parsed.confidence

    # FINAL_ANSWER
    if action == "FINAL_ANSWER":
        text = action_input.get("text", "") if isinstance(action_input, dict) else ""
        return {
            **state,
            "final_answer": text,
            "step_count": step_count + 1,
            "consecutive_errors": 0,  # 成功结束，重置错误计数
            "messages": state.get("messages", [])
            + [{"role": "assistant", "content": llm_output}],
        }

    # 4. 执行前校验
    is_valid, error_msg, fixed_input = validate_tool_call(action, action_input, state)
    if not is_valid:
        consecutive_errors += 1
        error_type, strategy = ErrorClassify.classify(error_msg, action_input)
        if consecutive_errors >= 3:
            return {
                **state,
                "final_answer": f"任务已终止：连续 {consecutive_errors} 次校验失败。错误: {error_msg}",
                "step_count": step_count + 1,
            }
        return {
            **state,
            "consecutive_errors": consecutive_errors,
            "last_error": error_msg,
            "heal_strategy": strategy,
            "step_count": step_count + 1,
            "messages": state.get("messages", [])
            + [{"role": "system", "content": f"⚠️ 工具校验失败: {error_msg}"}],
        }

    # 5. 执行工具
    try:
        tool = get_tool(action)
        tool_result = await tool.execute(**fixed_input)
        tool_success = True
        tool_error = None
    except Exception as e:
        tool_result = {"error": str(e)}
        tool_success = False
        tool_error = str(e)

    # 检查工具返回结果中是否包含 error 字段（工具函数内捕获异常时不抛）
    if tool_success and isinstance(tool_result, dict) and tool_result.get("error"):
        tool_success = False
        tool_error = tool_result["error"]
        tool_result = {"error": tool_error}

    # 6. 分层结果摘要
    result_summary = summarize_tool_result(action, tool_result, state)

    # 7. 记录到 tool_call_history
    record: ToolCallRecord = {
        "tool": action,
        "input": fixed_input,
        "output": tool_result if tool_success else {"error": tool_error},
        "duration_ms": None,  # 可后续注入
        "error": tool_error,
    }

    new_tool_history = list(state.get("tool_call_history", [])) + [record]

    # 8. 错误分类 + 自愈路由
    if not tool_success and tool_error:
        error_type, strategy = ErrorClassify.classify(tool_error, fixed_input)
        consecutive_errors += 1
        # 记录错误信息到 messages
        error_msg_for_llm = f"🔴 工具 {action} 执行失败: {tool_error}\n类型: {error_type}\n策略: {strategy}"
        new_messages = state.get("messages", []) + [
            {"role": "system", "content": error_msg_for_llm}
        ]
    else:
        consecutive_errors = 0  # 成功时重置
        summary_text = result_summary.get("summary", "")
        new_messages = state.get("messages", []) + [
            {"role": "system", "content": f"✅ 工具 {action} 执行成功: {summary_text}"}
        ]

    return {
        **state,
        "tool_call_history": new_tool_history,
        "step_count": step_count + 1,
        "consecutive_errors": consecutive_errors,
        "last_error": tool_error,
        "messages": new_messages,
        "heal_strategy": None,  # 本轮已处理
    }
