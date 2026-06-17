"""
Synthesizer 节点 — 最终答案合成

将工具执行结果、中间推理步骤、Analyst/Critic 输出整合为结构化的
Markdown 最终答案，写入 state['final_answer']。
"""

import json
from typing import Any, Optional

from services.agent.prompts.agent_prompts import SYNTHESIZER_PROMPT
from services.agent.state import AgentState
from services.llm_service import call_llm


async def synthesizer_node(state: AgentState) -> AgentState:
    """
    合成节点：将所有执行结果整合为最终答案（Markdown）。

    流程：
    1. 提取用户问题
    2. 格式化工具调用历史摘要（每种工具定制模板）
    3. 提取 messages 中的关键观察
    4. 读取 Analyst/Critic 输出（如存在）
    5. 调用 LLM 生成最终答案
    6. 写入 state['final_answer'] 并追加到 messages
    """
    state_clone = dict(state)

    # 1. 提取用户问题
    user_query = ""
    for msg in reversed(state_clone.get("messages", [])):
        if msg.get("role") == "user":
            user_query = msg.get("content", "")
            break

    # 2. 工具调用历史摘要（结构化）
    tool_summary = _format_tool_history(state_clone.get("tool_call_history", []))

    # 3. 提取消息摘要
    messages_summary = _extract_messages_summary(state_clone.get("messages", []))

    # 4. 获取 Analyst 和 Critic 输出（如果存在）
    analyst_insight = state_clone.get("analyst_insight")
    critic_feedback = state_clone.get("critic_feedback")

    if isinstance(analyst_insight, dict):
        analyst_insight = json.dumps(analyst_insight, ensure_ascii=False, indent=2)
    if isinstance(critic_feedback, dict):
        critic_feedback = json.dumps(critic_feedback, ensure_ascii=False, indent=2)

    # 5. 组装 Prompt
    system_prompt = SYNTHESIZER_PROMPT.format(
        user_query=user_query,
        task_type=state_clone.get("task_type", "未知"),
        tool_summary=tool_summary,
        messages_summary=messages_summary,
        analyst_insight=analyst_insight or "无",
        critic_feedback=critic_feedback or "无",
    )

    # 6. 调用 LLM
    try:
        final_answer = await call_llm(
            prompt="请根据上述要求生成最终答案。",
            system_message=system_prompt,
            temperature=0.3,
        )
    except Exception as e:
        final_answer = (
            f"## 生成最终答案时出错\n\n"
            f"抱歉，在合成分析报告时遇到了技术问题：{str(e)}\n\n"
            f"请稍后重试或联系管理员。"
        )
        print(f"[Synthesizer] LLM 调用失败: {e}")

    # 7. 后处理
    final_answer = final_answer.strip()

    # 8. 写入 state
    state_clone["final_answer"] = final_answer
    messages = list(state_clone.get("messages", []))
    messages.append({"role": "assistant", "content": final_answer})
    state_clone["messages"] = messages

    return state_clone


# ═══════════════════════════════════════════════════════════
# 辅助函数
# ═══════════════════════════════════════════════════════════


def _format_tool_history(tool_call_history: list) -> str:
    """
    将工具调用历史转换为简洁的文本摘要。

    为每种工具定制摘要模板，突出关键输出字段。
    """
    if not tool_call_history:
        return "无工具调用记录。"

    lines = []
    for idx, call in enumerate(tool_call_history, 1):
        tool = call.get("tool", "unknown")
        output = call.get("output", {})
        error = call.get("error")
        duration = call.get("duration_ms", 0)

        # 根据工具类型提取关键字段
        summary = ""
        if tool == "detect_image":
            total = ""
            dist = ""
            if isinstance(output, dict):
                total = output.get("total_count", 0)
                dist = output.get("class_distribution", {})
            summary = f"检测到 {total} 个目标，类别分布：{dist}"
        elif tool == "calculate_area":
            area_m2 = ""
            area_mu = ""
            if isinstance(output, dict):
                area_m2 = output.get("area_m2", 0)
                area_mu = output.get("area_mu", 0)
            summary = f"总面积 {area_m2} m²（{area_mu} 亩）"
        elif tool == "query_history":
            records = []
            if isinstance(output, dict):
                records = output.get("records", [])
            summary = f"查询到 {len(records)} 条历史记录"
        elif tool == "generate_report":
            summary = "报告已生成（详见最终答案）"
        elif tool == "detect_video":
            success = (
                output.get("success", False) if isinstance(output, dict) else False
            )
            summary = f"视频检测{'成功' if success else '失败'}"
        elif tool == "user_confirm":
            summary = "用户确认步骤"
        elif tool == "reasoning":
            raw = (
                output.get("reasoning", "") if isinstance(output, dict) else str(output)
            )
            summary = _truncate_text(raw, 120)
        else:
            summary = _truncate_text(str(output), 200)

        status = "✅" if not error else "❌"
        duration_str = f", {duration}ms" if duration else ""
        lines.append(f"{idx}. **{tool}**（{status}{duration_str}）: {summary}")

    return "\n".join(lines)


def _extract_messages_summary(messages: list, max_items: int = 6) -> str:
    """
    从对话历史中提取关键观察（排除用户问题本身和最终答案）。

    Args:
        messages: state 中的 messages 列表
        max_items: 最多提取最近 N 条

    Returns:
        摘要文本
    """
    important = []
    for msg in messages[-max_items:]:
        role = msg.get("role")
        content = msg.get("content", "")
        if (
            role == "assistant"
            and "最终答案" not in content
            and "任务计划" not in content
        ):
            important.append(f"Assistant: {_truncate_text(content, 150)}")
        elif role == "system":
            # 工具执行反馈
            important.append(f"系统: {_truncate_text(content, 150)}")
    if not important:
        return "无中间观察记录。"
    return "\n".join(important)


def _truncate_text(text: str, max_len: int = 150) -> str:
    """安全截断文本"""
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."
