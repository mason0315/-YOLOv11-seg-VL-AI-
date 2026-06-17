"""
查询工具：query_history

对接 PostgreSQL agent_detection_records 表，支持分页、按任务类型筛选。
数据库未就绪时自动降级为 Mock 数据。
"""

import json
import os
import sys
import time
from datetime import datetime, timezone
from typing import Optional

# 确保 backend 目录在路径中
_backend_dir = os.path.dirname(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
)
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

try:
    from db_config import async_session_factory, check_db_status
    from sqlalchemy import column, select, table, text
except ImportError:
    # 外部脚本测试时可能缺少这些依赖，提前暴露
    async_session_factory = None
    check_db_status = None

try:
    from . import Tool, register_tool
except ImportError:
    _tools_dir = os.path.dirname(os.path.abspath(__file__))
    _bdir = os.path.dirname(os.path.dirname(_tools_dir))
    if _bdir not in sys.path:
        sys.path.insert(0, _bdir)
    from services.agent.tools import Tool, register_tool

TOOL_QUERY_HISTORY = {
    "name": "query_history",
    "description": (
        "查询历史检测记录。支持按任务类型筛选、分页浏览。"
        "返回每条记录的概要信息（类型、时间、类别分布、目标数）"
    ),
    "parameters": {
        "limit": {
            "type": "integer",
            "default": 10,
            "description": "返回记录数，默认 10",
        },
        "task_type": {
            "type": "string",
            "enum": ["construction", "disaster", None],
            "description": "筛选任务类型（可选）",
        },
    },
    "returns": {
        "records": [
            {
                "id": "str",
                "task_type": "str",
                "filename": "str",
                "total_count": "int",
                "class_distribution": "dict",
                "avg_confidence": "float",
                "created_at": "str (ISO)",
            }
        ],
        "total": "int",
    },
}


# ── Mock 数据（降级用） ──────────────────────────────────────
_MOCK_RECORDS = [
    {
        "id": "mock-001",
        "task_type": "disaster",
        "filename": "test_landslide.tif",
        "total_count": 3,
        "class_distribution": {"landslide": 2, "flood": 1},
        "avg_confidence": 0.82,
        "created_at": datetime.now(timezone.utc).isoformat(),
    },
    {
        "id": "mock-002",
        "task_type": "construction",
        "filename": "site_survey.jpg",
        "total_count": 1,
        "class_distribution": {"construction_area": 1},
        "avg_confidence": 0.91,
        "created_at": datetime.now(timezone.utc).isoformat(),
    },
]


# ── 降级查询（Mock） ─────────────────────────────────────────


async def query_from_mock(limit: int = 10, task_type: Optional[str] = None) -> dict:
    """数据库不可用时返回 Mock 数据"""
    filtered = _MOCK_RECORDS
    if task_type:
        filtered = [r for r in _MOCK_RECORDS if r["task_type"] == task_type]
    return {"records": filtered[:limit], "total": len(filtered)}


# ── 统一入口 ─────────────────────────────────────────────────

_db_status_cache: Optional[dict] = None
_db_status_time: float = 0


async def query_history_tool(limit: int = 10, task_type: str = None) -> dict:
    """
    查询历史检测记录。

    优先使用 PostgreSQL；数据库未就绪时自动降级为 Mock。
    降级状态缓存 60 秒，期间不再重复探测。

    Args:
        limit: 返回记录数（默认 10）
        task_type: 筛选任务类型 ('construction' | 'disaster')

    Returns:
        {records: [...], total: int}
    """
    global _db_status_cache, _db_status_time

    # 如果依赖没装（外部测试），直接走 mock
    if check_db_status is None:
        return await query_from_mock(limit, task_type)

    now = time.time()

    if _db_status_cache and (now - _db_status_time) < 60:
        db_ok = _db_status_cache.get("available", False)
    else:
        status = await check_db_status()
        _db_status_cache = status
        _db_status_time = now
        db_ok = status.get("available", False)

    if not db_ok:
        return await query_from_mock(limit, task_type)

    try:
        return await _query_from_database(limit, task_type)
    except Exception:
        _db_status_cache = {"available": False, "error": "query failed"}
        _db_status_time = time.time()
        return await query_from_mock(limit, task_type)


async def _query_from_database(
    limit: int = 10, task_type: Optional[str] = None
) -> dict:
    """从 PostgreSQL 查询 agent_detection_records"""
    limit_val = min(limit, 100)

    records_table = table(
        "agent_detection_records",
        column("id"),
        column("session_id"),
        column("task_type"),
        column("filename"),
        column("total_count"),
        column("class_distribution"),
        column("avg_confidence"),
        column("conf_threshold"),
        column("created_at"),
    )

    query = (
        select(records_table)
        .order_by(records_table.c.created_at.desc())
        .limit(limit_val)
    )

    if task_type:
        query = query.where(records_table.c.task_type == task_type)

    async with async_session_factory() as session:
        result = await session.execute(query)
        rows = result.fetchall()

        count_query = select(records_table.c.id).order_by(
            records_table.c.created_at.desc()
        )
        if task_type:
            count_query = count_query.where(records_table.c.task_type == task_type)
        count_result = await session.execute(count_query)
        total = len(list(count_result))

    records = []
    for row in rows:
        rd = dict(row._mapping)
        cd = rd.get("class_distribution")
        if isinstance(cd, str):
            try:
                cd = json.loads(cd)
            except (json.JSONDecodeError, TypeError):
                cd = {}
        records.append(
            {
                "id": str(rd["id"]),
                "task_type": rd["task_type"],
                "session_id": str(rd["session_id"]),
                "filename": rd["filename"],
                "total_count": rd["total_count"],
                "class_distribution": cd or {},
                "avg_confidence": round(float(rd["avg_confidence"]), 3)
                if rd.get("avg_confidence")
                else None,
                "conf_threshold": float(rd["conf_threshold"])
                if rd.get("conf_threshold")
                else None,
                "created_at": rd["created_at"].isoformat()
                if rd.get("created_at")
                else None,
            }
        )

    return {"records": records[:limit], "total": total}


def register():
    register_tool(
        Tool(name="query_history", func=query_history_tool, schema=TOOL_QUERY_HISTORY)
    )
