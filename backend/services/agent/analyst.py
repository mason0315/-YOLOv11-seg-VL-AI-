"""
Analyst 节点 — 检测结果深度分析（模式识别、风险评级、趋势推断）

依赖 tool_call_history 中的 detect_image 和 query_history 结果，
输出 state['analyst_insight'] 供 Synthesizer 和 Critic 使用。
"""

import json
import re
from typing import Any, Optional

from services.agent.executor import JSONParser
from services.agent.prompts.agent_prompts import ANALYST_PROMPT
from services.agent.state import AgentState
from services.llm_service import call_llm


async def analyst_node(state: AgentState) -> AgentState:
    """
    分析节点：从检测结果中提取深度洞察（风险、模式、趋势）。

    写入 state['analyst_insight']:
        {"risk_level", "risk_score", "risk_factors", "patterns",
         "key_findings", "trend", "recommendations", "analysis_confidence"}
    """
    state_clone = dict(state)

    # 1. 提取检测相关结果
    detection_data = _extract_detection_results(
        state_clone.get("tool_call_history", [])
    )
    if not detection_data.get("detection"):
        state_clone["analyst_insight"] = {"error": "无检测数据可供分析"}
        return state_clone

    # 2. 提取历史数据（query_history 结果）
    history_data = _extract_history_results(state_clone.get("tool_call_history", []))

    # 3. 组装文本摘要
    detection_summary = _format_detection_summary(detection_data)
    history_summary = (
        _format_history_summary(history_data) if history_data else "无历史记录"
    )

    # 4. 调用 LLM
    system_prompt = ANALYST_PROMPT.format(
        task_type=state_clone.get("task_type", "construction"),
        detection_summary=detection_summary,
        history_summary=history_summary,
    )
    try:
        response = await call_llm(
            prompt="请基于上述检测数据进行深度分析并输出 JSON。",
            system_message=system_prompt,
            temperature=0.2,
        )
        analyst_json = _parse_json(response)
        if analyst_json is None:
            raise ValueError("JSON 解析失败")
    except Exception as e:
        analyst_json = {
            "risk_level": "未知",
            "risk_score": 50,
            "risk_factors": [f"分析失败: {str(e)[:50]}"],
            "patterns": [],
            "key_findings": [{"finding": "LLM 分析出错", "evidence": "无法获取"}],
            "trend": {"direction": "无历史数据", "change_rate": None},
            "recommendations": ["请检查 LLM 服务状态或重新检测"],
            "analysis_confidence": 0.0,
        }

    # 5. 写入 state
    state_clone["analyst_insight"] = analyst_json
    messages = list(state_clone.get("messages", []))
    findings_text = "; ".join(
        [f.get("finding", "") for f in analyst_json.get("key_findings", [])]
    )
    messages.append(
        {
            "role": "assistant",
            "content": (
                f"📊 **分析师洞察**\n"
                f"- 风险等级：{analyst_json.get('risk_level')}（评分 {analyst_json.get('risk_score')}）\n"
                f"- 关键发现：{findings_text}"
            ),
        }
    )
    state_clone["messages"] = messages
    return state_clone


# ═══════════════════════════════════════════════════════════════
# 辅助函数
# ═══════════════════════════════════════════════════════════════


def _extract_detection_results(tool_history: list) -> dict:
    """提取最近一次 detect_image 和 calculate_area 的结果"""
    detection = None
    area = None
    for call in reversed(tool_history):
        tool = call.get("tool")
        if tool == "detect_image" and detection is None:
            detection = call.get("output", {})
        elif tool == "calculate_area" and area is None:
            area = call.get("output", {})
    return {"detection": detection, "area": area}


def _format_detection_summary(data: dict) -> str:
    """将检测结果格式化为文本摘要"""
    det = data.get("detection", {}) or {}
    area = data.get("area", {}) or {}
    total = det.get("total_count", 0)
    class_dist = det.get("class_distribution", {})
    avg_conf = det.get("avg_confidence", 0) or 0
    area_m2 = area.get("area_m2", 0) or 0
    return (
        f"检测目标总数：{total}，类别分布：{class_dist}，"
        f"平均置信度：{avg_conf:.2f}；"
        f"计算总面积：{area_m2:.2f} 平方米。"
    )


def _extract_history_results(tool_history: list) -> list:
    """从 query_history 工具调用中提取历史记录"""
    for call in tool_history:
        if call.get("tool") == "query_history":
            records = call.get("output", {}).get("records", [])
            return records
    return []


def _format_history_summary(records: list) -> str:
    """将历史记录格式化为文本"""
    if not records:
        return "无"
    lines = []
    for rec in records[:3]:
        lines.append(
            f"- {rec.get('created_at', '?')}: {rec.get('task_type', '?')} 检测，"
            f"共 {rec.get('total_count', 0)} 个目标"
        )
    return "\n".join(lines)


def _parse_json(raw: str) -> Optional[dict]:
    """多层 JSON 解析（直接 → Markdown 剥离 → 平衡括号）"""
    text = raw.strip()
    if not text:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    if text.startswith("```"):
        cleaned = "\n".join(
            l for l in text.split("\n") if not l.strip().startswith("```")
        ).strip()
        if cleaned:
            try:
                return json.loads(cleaned)
            except json.JSONDecodeError:
                pass
    return JSONParser.regex_extract(raw)
