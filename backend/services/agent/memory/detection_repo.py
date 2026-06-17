"""
检测记录 DAO — agent_detection_records 表 CRUD

依赖：db_config.py（SQLAlchemy async + asyncpg）
表：agent_detection_records（见 agent_db_schema.sql）
"""

import json
import logging
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import uuid4

from db_config import async_session_factory
from sqlalchemy import String, cast, column, delete, func, select, table, text

logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════
# 表定义
# ═══════════════════════════════════════════════════════════════

_records = table(
    "agent_detection_records",
    column("id"),
    column("session_id"),
    column("task_type"),
    column("filename"),
    column("image_width"),
    column("image_height"),
    column("image_base64"),
    column("annotated_image_base64"),
    column("detections"),
    column("class_distribution"),
    column("total_count"),
    column("avg_confidence"),
    column("conf_threshold"),
    column("iou_threshold"),
    column("inference_time_ms"),
    column("model_version"),
    column("pixel_size_m"),
    column("location_name"),
    column("created_by"),
    column("created_at"),
    column("meta"),
)


# ═══════════════════════════════════════════════════════════════
# CREATE
# ═══════════════════════════════════════════════════════════════


async def save_detection(
    session_id: str,
    task_type: str,
    data: dict,
    created_by: str = "agent",
) -> str:
    """
    保存一次检测结果到 PostgreSQL。

    Args:
        session_id: Agent 会话 ID
        task_type: construction / disaster
        data: 检测工具返回的结果 dict
        created_by: 触发来源 user / agent

    Returns:
        新记录的 UUID

    异常安全：DB 不可用时只记日志，不抛出异常。
    """
    if not session_id:
        return ""

    record_id = str(uuid4())
    now = datetime.now(timezone.utc)

    detections = data.get("detections", [])
    class_dist = data.get("class_distribution", {})
    total = data.get("total_count", 0)

    try:
        stmt = _records.insert().values(
            id=record_id,
            session_id=session_id,
            task_type=task_type,
            filename=data.get("filename"),
            image_width=data.get("image_width"),
            image_height=data.get("image_height"),
            image_base64=data.get("image_base64"),
            annotated_image_base64=data.get("annotated_image_base64"),
            detections=_to_json(detections),
            class_distribution=_to_json(class_dist),
            total_count=total,
            avg_confidence=data.get("avg_confidence")
            or _calc_avg_confidence(detections),
            conf_threshold=data.get("conf_threshold"),
            iou_threshold=data.get("iou_threshold"),
            inference_time_ms=data.get("inference_time_ms"),
            model_version=data.get("model_version"),
            pixel_size_m=data.get("pixel_size_m", 0.5),
            location_name=data.get("location_name"),
            created_by=created_by,
            created_at=now,
            meta=_to_json(data.get("meta", {})),
        )
        async with async_session_factory() as session:
            await session.execute(stmt)
            await session.commit()

        logger.info(f"检测记录已保存: {record_id} ({total} 目标)")
        return record_id

    except Exception as e:
        logger.warning(f"检测记录保存失败: {e}")
        return ""  # 返回空字符串表示未保存


# ═══════════════════════════════════════════════════════════════
# READ
# ═══════════════════════════════════════════════════════════════


async def get_detection(record_id: str) -> Optional[dict]:
    """按 ID 查询单条检测记录"""
    if not record_id:
        return None
    try:
        stmt = select(_records).where(cast(_records.c.id, String) == record_id)
        async with async_session_factory() as session:
            result = await session.execute(stmt)
            row = result.fetchone()
        return _row_to_dict(row) if row else None
    except Exception as e:
        logger.warning(f"查询检测记录失败 ({record_id}): {e}")
        return None


async def list_detections(
    session_id: Optional[str] = None,
    task_type: Optional[str] = None,
    limit: int = 20,
    offset: int = 0,
) -> dict:
    """
    查询检测记录列表（支持分页和筛选）。

    Returns:
        {"records": [...], "total": int}
    """
    try:
        stmt = (
            select(_records)
            .order_by(_records.c.created_at.desc())
            .limit(min(limit, 100))
            .offset(offset)
        )
        count_stmt = select(func.count()).select_from(_records)

        if session_id:
            stmt = stmt.where(_records.c.session_id == session_id)
            count_stmt = count_stmt.where(_records.c.session_id == session_id)
        if task_type:
            stmt = stmt.where(_records.c.task_type == task_type)
            count_stmt = count_stmt.where(_records.c.task_type == task_type)

        async with async_session_factory() as session:
            rows = (await session.execute(stmt)).fetchall()
            total = (await session.execute(count_stmt)).scalar() or 0

        return {
            "records": [_row_to_dict(r) for r in rows],
            "total": total,
        }
    except Exception as e:
        logger.warning(f"查询检测记录列表失败: {e}")
        return {"records": [], "total": 0}


# ═══════════════════════════════════════════════════════════════
# DELETE
# ═══════════════════════════════════════════════════════════════


async def delete_detection(record_id: str) -> bool:
    """删除单条检测记录"""
    try:
        stmt = delete(_records).where(cast(_records.c.id, String) == record_id)
        async with async_session_factory() as session:
            result = await session.execute(stmt)
            await session.commit()
        return result.rowcount > 0
    except Exception as e:
        logger.warning(f"删除检测记录失败 ({record_id}): {e}")
        return False


# ═══════════════════════════════════════════════════════════════
# 工具函数
# ═══════════════════════════════════════════════════════════════


def _to_json(obj: Any) -> str:
    """安全序列化为 JSON 字符串"""
    return json.dumps(obj, ensure_ascii=False, default=str)


def _calc_avg_confidence(detections: list) -> Optional[float]:
    """计算检测列表的平均置信度"""
    confs = [d.get("confidence", 0) for d in detections if isinstance(d, dict)]
    return round(sum(confs) / len(confs), 3) if confs else None


def _row_to_dict(row) -> dict:
    """SQLAlchemy Row → dict，自动反序列化 JSONB 字段"""
    rd = dict(row._mapping)
    for field in ("detections", "class_distribution", "meta"):
        val = rd.get(field)
        if isinstance(val, str):
            try:
                rd[field] = json.loads(val)
            except (json.JSONDecodeError, TypeError):
                pass
    # UUID 转字符串
    from uuid import UUID

    for k, v in rd.items():
        if isinstance(v, UUID):
            rd[k] = str(v)
    if rd.get("created_at"):
        rd["created_at"] = rd["created_at"].isoformat()
    # 移除 None 字段
    return {k: v for k, v in rd.items() if v is not None}
