"""
对话记忆 DAO — agent_conversation_memory 表

永久保存每轮对话消息（user / assistant / system），
与 Redis 热缓存构成 L1+L2 两级记忆架构。
"""

import json
import logging
from datetime import datetime, timezone
from typing import Optional

from db_config import async_session_factory
from sqlalchemy import column, delete, func, select, table

logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════
# 表定义
# ═══════════════════════════════════════════════════════════════

_conv = table(
    "agent_conversation_memory",
    column("id"),
    column("session_id"),
    column("role"),
    column("content"),
    column("meta"),
    column("created_at"),
)


# ═══════════════════════════════════════════════════════════════
# 写
# ═══════════════════════════════════════════════════════════════


async def save_message(
    session_id: str,
    role: str,
    content: str,
    meta: Optional[dict] = None,
) -> int:
    """
    保存一条对话消息到 PostgreSQL。

    Args:
        session_id: 会话 ID
        role: user / assistant / system
        content: 消息内容
        meta: 附加元数据（如 token 数、工具调用信息等）

    Returns:
        新记录的自增 ID。失败时返回 0。
    """
    if not session_id or not role or not content:
        return 0

    try:
        stmt = (
            _conv.insert()
            .values(
                session_id=session_id,
                role=role,
                content=content,
                meta=json.dumps(meta or {}, ensure_ascii=False, default=str),
                created_at=datetime.now(timezone.utc),
            )
            .returning(_conv.c.id)
        )
        async with async_session_factory() as session:
            row = (await session.execute(stmt)).fetchone()
            await session.commit()
            return row[0] if row else 0
    except Exception as e:
        logger.warning(f"对话消息保存失败 ({session_id}/{role}): {e}")
        return 0


async def save_messages(session_id: str, messages: list[dict]) -> int:
    """
    批量保存多条消息。

    Args:
        session_id: 会话 ID
        messages: [{"role": str, "content": str, "meta": dict|None}, ...]

    Returns:
        成功保存的条数
    """
    count = 0
    for msg in messages:
        rid = await save_message(
            session_id=session_id,
            role=msg.get("role", "system"),
            content=msg.get("content", ""),
            meta=msg.get("meta"),
        )
        if rid:
            count += 1
    return count


# ═══════════════════════════════════════════════════════════════
# 读
# ═══════════════════════════════════════════════════════════════


async def load_messages(
    session_id: str,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    """
    从 PostgreSQL 加载会话的历史消息（按时间正序）。

    Args:
        session_id: 会话 ID
        limit: 最多返回条数
        offset: 跳过最近 N 条（用于分页加载）

    Returns:
        [{"role": str, "content": str, "created_at": str}, ...]
    """
    if not session_id:
        return []

    try:
        stmt = (
            select(_conv)
            .where(_conv.c.session_id == session_id)
            .order_by(_conv.c.created_at.asc())
            .limit(limit)
            .offset(offset)
        )
        async with async_session_factory() as session:
            rows = (await session.execute(stmt)).fetchall()

        return [
            {
                "role": r.role,
                "content": r.content,
                "created_at": r.created_at.isoformat() if r.created_at else "",
            }
            for r in rows
        ]
    except Exception as e:
        logger.warning(f"对话消息加载失败 ({session_id}): {e}")
        return []


async def count_messages(session_id: str) -> int:
    """统计会话的消息总数"""
    if not session_id:
        return 0
    try:
        stmt = (
            select(func.count())
            .select_from(_conv)
            .where(_conv.c.session_id == session_id)
        )
        async with async_session_factory() as session:
            return (await session.execute(stmt)).scalar() or 0
    except Exception as e:
        logger.warning(f"对话消息统计失败 ({session_id}): {e}")
        return 0


# ═══════════════════════════════════════════════════════════════
# 删
# ═══════════════════════════════════════════════════════════════


async def delete_session(session_id: str) -> int:
    """删除某会话的全部对话记录"""
    if not session_id:
        return 0
    try:
        stmt = delete(_conv).where(_conv.c.session_id == session_id)
        async with async_session_factory() as session:
            result = await session.execute(stmt)
            await session.commit()
        return result.rowcount or 0
    except Exception as e:
        logger.warning(f"对话记录删除失败 ({session_id}): {e}")
        return 0
