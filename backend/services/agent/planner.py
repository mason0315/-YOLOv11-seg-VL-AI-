"""
Planner 节点 — 任务规划

将用户请求分解为有序的执行步骤（task_plan），供 Executor 按计划执行。
若规划失败（JSON 解析失败 / 步骤为空），清空 task_plan 触发自由 ReAct 模式。
"""

import json
import re
from typing import Any, Optional

from services.agent.prompts.agent_prompts import PLANNER_PROMPT
from services.agent.state import AgentState
from services.agent.tools import TOOLS_REGISTRY, get_all_tool_descriptions
from services.llm_service import call_llm


async def planner_node(state: AgentState) -> AgentState:
    """
    规划节点：将用户请求拆解为步骤列表，写入 state['task_plan']。

    流程：
    1. 从 messages 提取最新用户问题
    2. 注入上下文（image_ref / task_type / 历史检测）
    3. 调用 LLM（temperature=0.2 保证稳定性）
    4. 多层 JSON 解析（_parse_plan_json）
    5. 验证步骤合法性（工具存在性、必填字段补齐）
    6. 写入 state 并返回
    """
    state_clone = dict(state)

    # 1. 提取最新用户问题
    user_query = ""
    for msg in reversed(state_clone.get("messages", [])):
        if msg.get("role") == "user":
            user_query = msg.get("content", "")
            break
    if not user_query:
        state_clone["task_plan"] = []
        return state_clone

    # 2. 准备工具描述
    tools_desc = get_all_tool_descriptions()

    # 3. 注入上下文
    context_parts = []
    if state_clone.get("image_ref"):
        context_parts.append(f"- 当前图像引用: {state_clone['image_ref']}")
        # 检查本地文件是否存在
        from services.agent.storage import resolve_image_base64

        if resolve_image_base64(state_clone["image_ref"]):
            context_parts.append("- 图像文件可用（base64 数据可读取）")
    if state_clone.get("task_type"):
        context_parts.append(f"- 任务类型: {state_clone['task_type']}")
    if state_clone.get("tool_call_history"):
        last_detection = next(
            (
                t
                for t in reversed(state_clone["tool_call_history"])
                if t.get("tool") == "detect_image"
            ),
            None,
        )
        if last_detection and last_detection.get("output"):
            output_str = str(last_detection["output"])[:200]
            context_parts.append(f"- 上一次检测摘要: {output_str}")
    context_str = "\n".join(context_parts) if context_parts else "无"

    # 4. 组装 Prompt
    system_prompt = PLANNER_PROMPT.format(tool_descriptions=tools_desc)
    user_prompt = f"""用户问题: {user_query}

已有上下文:
{context_str}

请生成 JSON 格式的任务计划。"""

    # 5. 调用 LLM
    try:
        response = await call_llm(
            prompt=user_prompt,
            system_message=system_prompt,
            temperature=0.2,
        )
    except Exception as e:
        print(f"[Planner] LLM 调用失败: {e}")
        state_clone["task_plan"] = []
        return state_clone

    # 6. 多层 JSON 解析
    plan_dict = _parse_plan_json(response)
    if (
        not plan_dict
        or "steps" not in plan_dict
        or not isinstance(plan_dict["steps"], list)
    ):
        print("[Planner] JSON 解析失败，降级为自由 ReAct 模式")
        state_clone["task_plan"] = []
        return state_clone

    # 7. 验证步骤合法性
    validated_steps = []
    for i, step in enumerate(plan_dict["steps"]):
        if not isinstance(step, dict):
            continue
        # 补齐 step_id
        if "step_id" not in step:
            step["step_id"] = i + 1
        # 补齐必填字段
        step.setdefault("description", f"第 {i + 1} 步")
        step.setdefault("action_input", {})
        step.setdefault("expected_output", "")
        step.setdefault("depends_on", [])
        step.setdefault("fallback", "skip")
        step.setdefault("condition", "")

        # 校验工具是否存在
        tool_name = step.get("tool")
        if tool_name and tool_name not in TOOLS_REGISTRY:
            step["tool"] = None
            step["description"] += f"（原计划调用 {tool_name}，但工具不可用，改为推理）"

        validated_steps.append(step)

    if not validated_steps:
        state_clone["task_plan"] = []
        return state_clone

    # 8. 写入 state
    state_clone["task_plan"] = validated_steps
    state_clone["current_step"] = 0
    state_clone["estimated_total_steps"] = plan_dict.get(
        "estimated_steps", len(validated_steps)
    )

    # 将计划摘要追加到 messages（便于前端展示）
    plan_summary_lines = [
        f"{s['step_id']}. {s['description']}"
        + (f" [{s['tool']}]" if s.get("tool") else " [推理]")
        for s in validated_steps
    ]
    messages = list(state_clone.get("messages", []))
    messages.append(
        {
            "role": "assistant",
            "content": (
                f"📋 已生成任务计划（共 {len(validated_steps)} 步）：\n"
                + "\n".join(plan_summary_lines)
            ),
        }
    )
    state_clone["messages"] = messages

    return state_clone


# ═══════════════════════════════════════════════════════════
# 辅助函数
# ═══════════════════════════════════════════════════════════


def _parse_plan_json(raw: str) -> Optional[dict]:
    """
    Planner 专有 JSON 解析器（3 层降级）：

    1. 直接 json.loads()
    2. 剥离 markdown ``` 包裹后解析
    3. 平衡括号提取第一个完整 JSON 对象
    """
    text = raw.strip()
    if not text:
        return None

    # 1. 直接解析
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # 2. 剥离 markdown 代码块
    if text.startswith("```"):
        lines = text.split("\n")
        # 去掉第一行 ``` 标记和最后一行 ``` 标记
        content_lines = []
        for l in lines:
            stripped = l.strip()
            if stripped.startswith("```"):
                continue
            content_lines.append(l)
        cleaned = "\n".join(content_lines).strip()
        if cleaned:
            try:
                return json.loads(cleaned)
            except json.JSONDecodeError:
                pass

    # 3. 平衡括号匹配提取第一个完整 { ... }
    return _extract_balanced_json(text)


def _extract_balanced_json(text: str) -> Optional[dict]:
    """平衡括号匹配提取第一个完整的 JSON 对象"""
    start = text.find("{")
    if start < 0:
        return None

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
                try:
                    return json.loads(text[start : i + 1])
                except json.JSONDecodeError:
                    return None
    return None


def resolve_placeholders(
    action_input: dict, tool_call_history: list, context: Optional[dict] = None
) -> dict:
    """
    解析 action_input 中的占位符。

    支持两种格式：
    - ${{step_X.output.Y}}  → 从 tool_call_history 中查找步骤 X 的输出字段 Y
    - ${{context.XXX}}     → 从 context 字典中查找字段 XXX（如 image_ref）

    Args:
        action_input: step 的 action_input 字典
        tool_call_history: state 中累积的工具调用历史
        context: 额外的上下文数据（通常来自 state，如 image_ref）

    Returns:
        替换占位符后的新字典
    """
    resolved = {}
    for key, value in action_input.items():
        if isinstance(value, str):

            def _step_replacer(m: re.Match) -> str:
                step_idx = int(m.group(1)) - 1
                field_name = m.group(2)
                if 0 <= step_idx < len(tool_call_history):
                    step_output = tool_call_history[step_idx].get("output", {})
                    if isinstance(step_output, dict):
                        return str(step_output.get(field_name, m.group(0)))
                    return str(step_output)
                return m.group(0)

            def _context_replacer(m: re.Match) -> str:
                field_name = m.group(1)
                if context and field_name in context:
                    val = context[field_name]
                    return val if isinstance(val, str) else str(val)
                return m.group(0)

            # 先替换 step_X.output.Y
            result = re.sub(r"\$\{step_(\d+)\.output\.(\w+)\}", _step_replacer, value)
            # 再替换 context.XXX
            result = re.sub(r"\$\{context\.(\w+)\}", _context_replacer, result)
            resolved[key] = result
        else:
            resolved[key] = value
    return resolved
