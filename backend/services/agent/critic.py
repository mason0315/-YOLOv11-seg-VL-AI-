"""
Critic 节点 — 检测质量评审（置信度分布、漏标/误标、覆盖完整性）

输出 state['critic_feedback']，供 Synthesizer 整合到最终答案。
"""

import json
from typing import Any, Optional

from services.agent.executor import JSONParser
from services.agent.prompts.agent_prompts import CRITIC_PROMPT
from services.agent.state import AgentState
from services.llm_service import call_llm


async def critic_node(state: AgentState) -> AgentState:
    """
    质量评审节点：评估检测结果的可信度，提出改进建议。

    写入 state['critic_feedback']:
        {"quality_score", "dimensions", "issues", "suggestions", "improvement_actions"}
    """
    state_clone = dict(state)

    # 1. 获取检测原始数据和推理参数
    detect_output = None
    conf_threshold = 0.25
    iou_threshold = 0.45
    for call in state_clone.get("tool_call_history", []):
        if call.get("tool") == "detect_image":
            detect_output = call.get("output", {})
            inputs = call.get("input", {})
            conf_threshold = inputs.get("conf_threshold", 0.25)
            iou_threshold = inputs.get("iou_threshold", 0.45)
            break

    if not detect_output or not detect_output.get("detections"):
        state_clone["critic_feedback"] = {"error": "无检测结果，无法进行质量评估"}
        return state_clone

    detections = detect_output.get("detections", [])

    # 2. 计算辅助统计数据
    confidences = [d.get("confidence", 0) for d in detections]
    low_conf_count = sum(1 for c in confidences if c < 0.5)
    low_conf_ratio = low_conf_count / len(confidences) if confidences else 0

    # 检测框面积（粗略估计覆盖完整性）
    bbox_areas = []
    for d in detections:
        bbox = d.get("bbox", [0, 0, 0, 0])
        area = 0
        if isinstance(bbox, (list, tuple)) and len(bbox) >= 4:
            area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1])
        elif isinstance(bbox, dict):
            w = bbox.get("w", bbox.get("width", 0))
            h = bbox.get("h", bbox.get("height", 0))
            area = w * h
        bbox_areas.append(area)
    total_bbox_area = sum(bbox_areas)

    # 3. 组装检测详情文本
    detection_details = _format_detections_for_critic(
        detections, low_conf_ratio, total_bbox_area
    )

    # 4. 调用 LLM
    system_prompt = CRITIC_PROMPT.format(
        task_type=state_clone.get("task_type", "construction"),
        detection_details=detection_details,
        conf_threshold=conf_threshold,
        iou_threshold=iou_threshold,
    )
    try:
        response = await call_llm(
            prompt="请评估检测质量并输出 JSON。",
            system_message=system_prompt,
            temperature=0.2,
        )
        critic_json = _parse_json(response)
        if critic_json is None:
            raise ValueError("JSON 解析失败")
    except Exception as e:
        critic_json = {
            "quality_score": 3,
            "dimensions": {
                "confidence_distribution": 3,
                "miss_risk": 3,
                "false_positive_risk": 3,
                "coverage_completeness": 3,
            },
            "issues": [f"评估过程出错: {str(e)[:60]}，采用默认评分"],
            "suggestions": ["建议重新检测或检查模型"],
            "improvement_actions": {
                "adjust_conf_threshold": None,
                "adjust_iou_threshold": None,
                "need_retrain": False,
            },
        }

    # 5. 写入 state
    state_clone["critic_feedback"] = critic_json
    messages = list(state_clone.get("messages", []))
    messages.append(
        {
            "role": "assistant",
            "content": (
                f"🔍 **质量评审反馈**\n"
                f"综合质量得分：{critic_json.get('quality_score')}/5\n"
                f"主要问题：{'；'.join(critic_json.get('issues', ['无']))}"
            ),
        }
    )
    state_clone["messages"] = messages
    return state_clone


# ═══════════════════════════════════════════════════════════════
# 辅助函数
# ═══════════════════════════════════════════════════════════════


def _format_detections_for_critic(
    detections: list, low_conf_ratio: float, total_bbox_area: float
) -> str:
    """格式化检测详情（截断至前 20 个目标避免 token 超限）"""
    if not detections:
        return "无检测目标。"

    sample = detections[:20]
    lines = [
        f"低置信度（<0.5）比例：{low_conf_ratio * 100:.1f}%",
        f"检测框总面积（像素）：{total_bbox_area:.0f}",
        "各目标详情（类别、置信度、bbox、像素面积）：",
    ]
    for idx, d in enumerate(sample, 1):
        cls = d.get("class_name", "unknown")
        conf = d.get("confidence", 0)
        bbox = d.get("bbox", [])
        area_px = d.get("mask_area_pixels", 0)
        lines.append(
            f"  {idx}. {cls} conf={conf:.2f} bbox={bbox} mask_area={area_px}px²"
        )

    if len(detections) > 20:
        lines.append(f"  ... 还有 {len(detections) - 20} 个目标未列出")

    return "\n".join(lines)


def _parse_json(raw: str) -> Optional[dict]:
    """多层 JSON 解析"""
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
