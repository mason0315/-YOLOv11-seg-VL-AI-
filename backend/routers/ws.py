"""
WebSocket 路由 — Agent 与前端的实时通信
"""

from typing import Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter(prefix="/ws", tags=["WebSocket"])

# 连接管理：存储所有活跃的 WebSocket 客户端
connected_clients: Set[WebSocket] = set()


@router.websocket("/agent")
async def websocket_agent(websocket: WebSocket):
    """
    Agent 与前端的 WebSocket 连接端点。
    用于：
    - 发送确认请求到前端
    - 接收前端用户响应
    """
    await websocket.accept()
    connected_clients.add(websocket)
    try:
        while True:
            # 接收前端消息
            data = await websocket.receive_json()
            print(f"收到前端消息: {data}")

            # 处理确认响应
            if data.get("type") == "confirm_response":
                # TODO: 转发给对应的 Agent 任务（需要任务 ID 关联）
                # await forward_to_agent(data)
                print(f"处理确认响应: {data}")

    except WebSocketDisconnect:
        connected_clients.remove(websocket)
        print("WebSocket 客户端断开连接")


async def send_websocket_message(message: dict):
    """
    向所有连接的 WebSocket 客户端发送消息。
    用于从 Agent 工具发送确认请求。
    """
    if not connected_clients:
        print("警告: 没有活跃的 WebSocket 客户端连接")
        return False

    success_count = 0
    for client in connected_clients:
        try:
            await client.send_json(message)
            success_count += 1
        except Exception as e:
            print(f"发送 WebSocket 消息失败: {e}")
            connected_clients.remove(client)

    return success_count > 0


async def check_websocket_status() -> dict:
    """
    检查 WebSocket 连接状态。
    返回: {"available": bool, "connected_clients": int}
    """
    return {
        "available": len(connected_clients) > 0,
        "connected_clients": len(connected_clients),
    }
