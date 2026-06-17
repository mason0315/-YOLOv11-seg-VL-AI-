"""
报告工具：generate_report, user_confirm

generate_report → 对接现有 /api/llm/analyze 接口，生成风险分析/质量审核/摘要报告。
user_confirm → 通过 WebSocket 向前端发送确认请求（暂未实现，先返回模拟结果）。
"""

import os

import httpx

try:
    from . import Tool, register_tool
except ImportError:
    import sys

    _tools_dir = os.path.dirname(os.path.abspath(__file__))
    _backend_dir = os.path.dirname(os.path.dirname(_tools_dir))
    if _backend_dir not in sys.path:
        sys.path.insert(0, _backend_dir)
    from services.agent.tools import Tool, register_tool

# 内部 API 地址，支持环境变量覆盖
INTERNAL_API_BASE = os.environ.get("INTERNAL_API_BASE", "http://localhost:8000")

TOOL_GENERATE_REPORT = {
    "name": "generate_report",
    "description": "调用 LLM 根据检测结果生成结构化分析报告。支持三种报告类型："
    "risk（风险评估）、quality（标注质量审核）、summary（检测摘要）。",
    "parameters": {
        "task": {
            "type": "string",
            "enum": ["construction", "disaster"],
            "description": "任务类型（必须与检测数据对应）",
        },
        "annotated_image_base64": {
            "type": "string",
            "description": "标注后的图片 base64（用于视觉分析）",
        },
        "detection_data": {
            "type": "array",
            "description": "YOLO 检测结果列表（含 class_name, confidence, bbox 等）",
        },
        "report_type": {
            "type": "string",
            "enum": ["risk", "quality", "summary"],
            "default": "summary",
            "description": "报告类型：risk=风险评估, quality=质量审核, summary=检测摘要",
        },
    },
    "returns": {
        "success": "bool",
        "report_type": "str",
        "content": "str (Markdown/JSON)",
        "inference_time_ms": "int",
    },
}


async def generate_report_tool(
    task: str,
    annotated_image_base64: str = "",
    detection_data: list[dict] = None,
    report_type: str = "summary",
) -> dict:
    """
    调用 /api/llm/analyze 接口生成分析报告。

    Args:
        task: 'construction' 或 'disaster'
        annotated_image_base64: 标注图 base64（用于需要视觉的 report_type）
        detection_data: 检测数据列表（必须）
        report_type: 'risk'（风险评估）| 'quality'（质量审核）| 'summary'（摘要）

    Returns:
        { success, report_type, content, inference_time_ms }
    """
    # ── 1. 校验参数 ──
    if task not in ("construction", "disaster"):
        return {
            "success": False,
            "error": f"无效任务类型: {task}",
            "report_type": report_type,
            "content": "",
            "inference_time_ms": 0,
        }

    if not detection_data:
        return {
            "success": False,
            "error": "缺少 detection_data",
            "report_type": report_type,
            "content": "",
            "inference_time_ms": 0,
        }

    # 摘要模式不需要图片，risk 和 quality 需要
    needs_image = report_type in ("risk", "quality")
    image_b64 = annotated_image_base64 if not needs_image else annotated_image_base64

    endpoint = f"{INTERNAL_API_BASE}/api/llm/analyze"
    payload = {
        "task": task,
        "annotated_image_base64": image_b64 or "",
        "detection_data": detection_data,
        "type": report_type,
    }

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(120.0, connect=10.0)
        ) as client:
            resp = await client.post(endpoint, json=payload)

        if resp.status_code != 200:
            return {
                "success": False,
                "error": f"报告生成失败 {resp.status_code}: {resp.text[:200]}",
                "report_type": report_type,
                "content": "",
                "inference_time_ms": 0,
            }

        result = resp.json()
        return {
            "success": True,
            "report_type": report_type,
            "content": result,  # 返回完整 JSON 结果
            "inference_time_ms": result.get("inference_time_ms", 0),
        }

    except httpx.TimeoutException:
        return {
            "success": False,
            "error": "报告生成超时（120s）",
            "report_type": report_type,
            "content": "",
            "inference_time_ms": 0,
        }
    except httpx.RequestError as e:
        return {
            "success": False,
            "error": f"报告生成请求失败: {str(e)}",
            "report_type": report_type,
            "content": "",
            "inference_time_ms": 0,
        }


TOOL_USER_CONFIRM = {
    "name": "user_confirm",
    "description": "高风险操作前向用户请求确认。此工具不执行业务操作，仅弹窗确认。",
    "parameters": {
        "message": {"type": "string", "description": "向用户展示的确认信息"},
        "timeout_seconds": {"type": "integer", "default": 30},
    },
    "returns": {"confirmed": "bool"},
}


# ── user_confirm 暂不实现 ──


async def user_confirm_tool(message: str, timeout_seconds: int = 30) -> dict:
    """
    通过 WebSocket 向前端发送确认请求，等待用户响应。

    Args:
        message: 向用户展示的确认信息
        timeout_seconds: 超时时间（秒），默认 30s

    Returns:
        {confirmed: bool, message: str, response_time_ms: int}
        - confirmed: 用户是否确认
        - response_time_ms: 用户响应耗时（毫秒）
        - message: 原始确认消息
    """
    import time
    import uuid

    try:
        from routers.ws import check_websocket_status, send_websocket_message
    except ImportError:
        return {
            "confirmed": False,
            "message": message,
            "response_time_ms": 0,
            "note": "WebSocket 模块未找到 (routers.ws 不可用)",
        }

    # 1. 检查 WebSocket 连接状态
    ws_status = await check_websocket_status()
    if not ws_status.get("available"):
        return {
            "confirmed": False,
            "message": message,
            "response_time_ms": 0,
            "note": f"WebSocket 未就绪（{ws_status.get('connected_clients', 0)} 个客户端）",
        }

    # 2. 生成唯一请求 ID
    request_id = str(uuid.uuid4())

    # 3. 构造确认请求消息
    confirm_message = {
        "type": "confirm_request",
        "message": message,
        "timeout": timeout_seconds,
        "request_id": request_id,
        "timestamp": int(time.time() * 1000),
    }

    # 4. 发送 WebSocket 消息
    try:
        sent = await send_websocket_message(confirm_message)
        if not sent:
            return {
                "confirmed": False,
                "message": message,
                "response_time_ms": 0,
                "note": "WebSocket 消息发送失败",
            }
    except Exception as e:
        return {
            "confirmed": False,
            "message": message,
            "response_time_ms": 0,
            "note": f"WebSocket 发送异常: {str(e)}",
        }

    # 5. 等待用户响应（当前简化：立即返回，实际需要状态管理）
    # TODO: 实际项目中需要等待前端响应
    # user_response = await wait_for_response(request_id, timeout_seconds)

    # 6. 返回结果（当前：模拟等待，后续替换为真实响应）
    return {
        "confirmed": False,
        "message": message,
        "response_time_ms": 0,
        "note": "user_confirm WebSocket 已发送，等待前端响应",
        "request_id": request_id,
        "ws_status": ws_status,
    }


def register():
    register_tool(
        Tool(
            name="generate_report",
            func=generate_report_tool,
            schema=TOOL_GENERATE_REPORT,
        )
    )
    register_tool(
        Tool(name="user_confirm", func=user_confirm_tool, schema=TOOL_USER_CONFIRM)
    )
