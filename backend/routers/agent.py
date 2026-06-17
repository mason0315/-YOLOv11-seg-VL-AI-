"""
Agent 路由 — REST API + WebSocket 流式执行
"""

import json
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from services.agent.orchestrator import run, run_stream
from services.agent.tools import get_all_tool_descriptions

router = APIRouter(prefix="/api/agent", tags=["Agent"])


# ═══════════════════════════════════════════════════════════════
# 请求/响应模型
# ═══════════════════════════════════════════════════════════════


class AgentRunRequest(BaseModel):
    query: str
    session_id: str = ""
    task_type: str = "construction"
    image_ref: Optional[str] = None
    max_steps: int = 8


class AgentRunResponse(BaseModel):
    session_id: str
    final_answer: str
    step_count: int
    tool_calls: int
    consecutive_errors: int


# ═══════════════════════════════════════════════════════════════
# REST 端点
# ═══════════════════════════════════════════════════════════════


@router.get("/tools", summary="列出可用工具")
async def list_tools():
    """返回所有可用工具的名称、描述和参数"""
    descs = get_all_tool_descriptions()
    return {"tools": descs, "count": len(descs.split("\n")) if descs else 0}


@router.get("/status", summary="Agent 服务健康检查")
async def agent_status():
    """检查 Agent 核心依赖状态"""
    results = {"agent": True}

    # Redis
    try:
        from services.agent.memory import check_redis_health

        redis_status = await check_redis_health()
        results["redis"] = redis_status
    except Exception as e:
        results["redis"] = {"available": False, "error": str(e)}

    # PostgreSQL
    try:
        from db_config import check_db_status

        db_status = await check_db_status()
        results["postgresql"] = db_status
    except Exception as e:
        results["postgresql"] = {"available": False, "error": str(e)}

    # WebSocket
    try:
        from routers.ws import check_websocket_status

        ws_status = await check_websocket_status()
        results["websocket"] = ws_status
    except Exception:
        results["websocket"] = {"available": False, "connected_clients": 0}

    return results


@router.post("/run", summary="执行 Agent（同步）")
async def agent_run(req: AgentRunRequest):
    """接收用户输入，执行完整 Agent Pipeline，返回最终答案"""
    if not req.session_id:
        req.session_id = str(uuid.uuid4())

    try:
        result = await run(
            query=req.query,
            session_id=req.session_id,
            task_type=req.task_type,
            image_ref=req.image_ref,
            max_steps=req.max_steps,
        )
        return AgentRunResponse(
            session_id=req.session_id,
            final_answer=result.get("final_answer", ""),
            step_count=result.get("step_count", 0),
            tool_calls=len(result.get("tool_call_history", [])),
            consecutive_errors=result.get("consecutive_errors", 0),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent 执行失败: {str(e)}")


@router.get("/sessions/{session_id}", summary="查询会话记忆")
async def get_session(session_id: str):
    """查询历史 Agent 会话"""
    try:
        from services.agent.memory import SessionMemory

        data = await SessionMemory.load(session_id)
        if data is None:
            # 尝试从 PostgreSQL 加载
            from services.agent.memory import load_messages

            msgs = await load_messages(session_id)
            if msgs:
                return {
                    "session_id": session_id,
                    "messages": msgs,
                    "source": "postgresql",
                }
            raise HTTPException(status_code=404, detail=f"会话 {session_id} 不存在")
        return {
            "session_id": session_id,
            "messages": data.get("messages", []),
            "source": "redis",
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/sessions/{session_id}", summary="清除会话记忆")
async def delete_session(session_id: str):
    """清除指定会话记忆（Redis + PostgreSQL）"""
    try:
        from services.agent.memory import SessionMemory, delete_conversation

        await SessionMemory.delete(session_id)
        await delete_conversation(session_id)
        return {"deleted": True, "session_id": session_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ═══════════════════════════════════════════════════════════════
# WebSocket 流式端点
# ═══════════════════════════════════════════════════════════════


@router.websocket("/stream")
async def agent_stream(websocket: WebSocket):
    """
    Agent 流式执行 WebSocket 端点。

    前端发送：
        {"query": "...", "session_id": "...", "task_type": "construction"}

    后端推送事件：
        {"type": "plan",      "data": {"steps": [...]}}
        {"type": "tool_call", "data": {"tool": str, "input": dict, "output": dict}}
        {"type": "error",     "data": {"tool": str, "error": str}}
        {"type": "final",     "data": {"answer": str}}
    """
    await websocket.accept()
    session_id = ""

    try:
        # 接收前端参数
        data = await websocket.receive_json()
        query = data.get("query", "")
        session_id = data.get("session_id", str(uuid.uuid4()))
        task_type = data.get("task_type", "construction")
        image_ref = data.get("image_ref")
        max_steps = data.get("max_steps", 8)

        if not query:
            await websocket.send_json(
                {"type": "error", "data": {"error": "query 不能为空"}}
            )
            await websocket.close()
            return

        # 执行流式 Agent
        async for event in run_stream(
            query, session_id, task_type, image_ref, max_steps
        ):
            try:
                await websocket.send_json(event)
            except WebSocketDisconnect:
                return

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "data": {"error": str(e)}})
        except WebSocketDisconnect:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass
