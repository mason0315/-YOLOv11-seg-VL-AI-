"""
Redis 会话记忆 — 异步连接池 + SessionMemory

依赖：redis>=5.0.0
配置：从 config.py 读取 REDIS_HOST / REDIS_PORT / REDIS_DB / REDIS_PASSWORD 等
"""

import asyncio
import json
import logging
import sys
from typing import Any, Optional

import redis.asyncio as redis

# Windows 兼容：redis-py 的 asyncio 实现依赖 SelectorEventLoop
if sys.platform == "win32":
    try:
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    except AttributeError:
        pass
from config import (
    REDIS_DB,
    REDIS_HOST,
    REDIS_PASSWORD,
    REDIS_POOL_SIZE,
    REDIS_PORT,
    REDIS_SESSION_TTL,
)

logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════
# 全局连接池（单例）
# ═══════════════════════════════════════════════════════════════

_pool: Optional[redis.ConnectionPool] = None


def _get_pool() -> redis.ConnectionPool:
    """获取或创建全局 Redis 连接池（线程安全）"""
    global _pool
    if _pool is None:
        _pool = redis.ConnectionPool(
            host=REDIS_HOST,
            port=REDIS_PORT,
            db=REDIS_DB,
            password=REDIS_PASSWORD,
            max_connections=REDIS_POOL_SIZE,
            decode_responses=True,
            socket_connect_timeout=5,
            socket_timeout=5,
            retry_on_timeout=True,
        )
    return _pool


async def get_client() -> redis.Redis:
    """获取 Redis 客户端实例（从连接池获取连接）"""
    return redis.Redis(connection_pool=_get_pool())


async def close_pool():
    """关闭连接池（应用关闭时调用）"""
    global _pool
    if _pool:
        await _pool.disconnect()
        _pool = None


# ═══════════════════════════════════════════════════════════════
# SessionMemory
# ═══════════════════════════════════════════════════════════════

# Key 命名空间
_KEY_SESSION = "agent:session:{session_id}"
_KEY_CTX = "agent:ctx:{session_id}:{key}"


class SessionMemory:
    """
    Agent 会话记忆管理。

    提供三个核心方法：
    - save(session_id, data): 持久化完整会话
    - load(session_id): 读取完整会话
    - update_context(session_id, key, value): 更新指定字段
    """

    @staticmethod
    def _session_key(session_id: str) -> str:
        return _KEY_SESSION.format(session_id=session_id)

    @staticmethod
    def _ctx_key(session_id: str, key: str) -> str:
        return _KEY_CTX.format(session_id=session_id, key=key)

    # ── 写 ──────────────────────────────────────────────────

    @staticmethod
    async def save(session_id: str, data: dict) -> None:
        """
        将会话数据序列化 JSON 存入 Redis。

        Args:
            session_id: 会话 ID
            data: 要持久化的完整会话数据（通常为 AgentState）
        """
        if not session_id:
            raise ValueError("session_id 不能为空")

        try:
            client = await get_client()
            serialized = json.dumps(data, ensure_ascii=False, default=str)
            await client.setex(
                SessionMemory._session_key(session_id),
                REDIS_SESSION_TTL,
                serialized,
            )
            logger.debug(f"会话 {session_id} 已保存（{len(serialized)} bytes）")
        except redis.RedisError as e:
            logger.warning(f"Redis 保存失败（会话 {session_id}）: {e}")
            # gracefully degrade：不抛出异常，仅记录日志

    @staticmethod
    async def update_context(session_id: str, key: str, value: Any) -> None:
        """
        更新会话上下文中特定字段。

        Args:
            session_id: 会话 ID
            key: 字段名
            value: 字段值（会被 JSON 序列化）
        """
        if not session_id or not key:
            return

        try:
            client = await get_client()
            serialized = json.dumps(value, ensure_ascii=False, default=str)
            await client.setex(
                SessionMemory._ctx_key(session_id, key),
                REDIS_SESSION_TTL,
                serialized,
            )
        except redis.RedisError as e:
            logger.warning(f"Redis 更新上下文失败（{session_id}.{key}）: {e}")

    # ── 读 ──────────────────────────────────────────────────

    @staticmethod
    async def load(session_id: str) -> Optional[dict]:
        """
        读取会话数据。

        Args:
            session_id: 会话 ID

        Returns:
            反序列化后的 dict，不存在时返回 None
        """
        if not session_id:
            return None

        try:
            client = await get_client()
            raw = await client.get(SessionMemory._session_key(session_id))
            if raw is None:
                return None
            return json.loads(raw)
        except (redis.RedisError, json.JSONDecodeError) as e:
            logger.warning(f"Redis 读取失败（会话 {session_id}）: {e}")
            return None

    @staticmethod
    async def exists(session_id: str) -> bool:
        """检查会话是否存在"""
        try:
            client = await get_client()
            return bool(await client.exists(SessionMemory._session_key(session_id)))
        except redis.RedisError:
            return False

    @staticmethod
    async def delete(session_id: str) -> None:
        """删除会话数据"""
        try:
            client = await get_client()
            await client.delete(SessionMemory._session_key(session_id))
        except redis.RedisError as e:
            logger.warning(f"Redis 删除失败（会话 {session_id}）: {e}")

    @staticmethod
    async def update_state(session_id: str, state: dict) -> None:
        """
        便捷方法：将 AgentState 保存到 Redis（调用 save）。
        语义化别名，用于 executor_node 中保存每轮执行后的状态。
        """
        await SessionMemory.save(session_id, state)


# ═══════════════════════════════════════════════════════════════
# 健康检查
# ═══════════════════════════════════════════════════════════════


async def check_redis_health() -> dict:
    """检查 Redis 连接状态"""
    try:
        client = await get_client()
        pong = await client.ping()
        info = await client.info("server")
        return {
            "available": pong,
            "version": info.get("redis_version", "unknown"),
            "host": REDIS_HOST,
            "port": REDIS_PORT,
            "pool_size": _get_pool().max_connections if _pool else 0,
        }
    except Exception as e:
        return {"available": False, "error": str(e)}
