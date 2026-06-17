"""
AI 分析路由 — 标注合理性分析 + 风险分析 + 问答
"""

import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from services.llm_service import (
    analyze_annotation_quality,
    analyze_risk,
    chat_about_results,
    chat_thinking_chain,
    check_llm_status,
)

router = APIRouter(prefix="/api/llm", tags=["AI 分析"])


class AnalysisRequest(BaseModel):
    task: str = Field(..., description="construction | disaster")
    annotated_image_base64: str = Field(..., description="标注图片 base64")
    detection_data: list[dict] = Field(..., description="YOLO 检测结果")
    type: str = Field("quality", description="quality | risk")


class ChatRequest(BaseModel):
    task: str = Field(...)
    annotated_image_base64: str = Field("")
    detection_data: list[dict] = Field(...)
    question: str = Field(...)
    mode: str = Field("direct", description="direct | thinking")


@router.post("/analyze", summary="AI 分析")
async def ai_analyze(req: AnalysisRequest):
    """标注合理性分析 或 风险分析"""
    if req.task not in ("construction", "disaster"):
        raise HTTPException(400, f"未知任务: {req.task}")

    t0 = time.time()
    try:
        if req.type == "quality":
            result = await analyze_annotation_quality(
                req.annotated_image_base64, req.detection_data, req.task
            )
        else:
            result = await analyze_risk(
                req.annotated_image_base64, req.detection_data, req.task
            )
        result["inference_time_ms"] = round((time.time() - t0) * 1000, 1)
        return result
    except Exception as e:
        raise HTTPException(500, f"AI 分析失败: {str(e)}")


@router.post("/chat", summary="交互问答")
async def ai_chat(req: ChatRequest):
    if req.task not in ("construction", "disaster"):
        raise HTTPException(400, f"未知任务: {req.task}")
    try:
        if req.mode == "thinking":
            result = await chat_thinking_chain(
                req.annotated_image_base64, req.detection_data, req.question, req.task
            )
            return {"success": True, "mode": "thinking", **result}
        else:
            answer = await chat_about_results(
                req.annotated_image_base64, req.detection_data, req.question, req.task
            )
            return {
                "success": True,
                "mode": "direct",
                "question": req.question,
                "answer": answer,
            }
    except Exception as e:
        raise HTTPException(500, f"问答失败: {str(e)}")


@router.get("/status", summary="LLM 状态")
async def llm_status():
    return await check_llm_status()
