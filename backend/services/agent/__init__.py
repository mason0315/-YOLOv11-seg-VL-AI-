"""
Agent 工具模块 - 主入口
导入并注册所有工具到全局工具注册表
"""

from .tools.calculation_tools import register as register_calc
from .tools.detect_tools import register as register_detect
from .tools.query_tools import register as register_query
from .tools.report_tools import register as register_report


def ensure_all_tools_registered():
    """确保所有工具都已注册到 TOOLS_REGISTRY"""
    register_detect()
    register_query()
    register_report()
    register_calc()

    from .tools import TOOLS_REGISTRY

    expected_tools = [
        "detect_image",
        "calculate_area",
        "query_history",
        "generate_report",
        "detect_video",
        "user_confirm",
    ]

    missing = [t for t in expected_tools if t not in TOOLS_REGISTRY]
    if missing:
        raise RuntimeError(f"工具注册失败，缺少: {missing}")

    print(f"成功注册 {len(TOOLS_REGISTRY)} 个工具: {list(TOOLS_REGISTRY.keys())}")


ensure_all_tools_registered()

# 导出，供外部使用
from .tools import (
    TOOLS_REGISTRY,
    Tool,
    get_all_tool_descriptions,
    get_tool,
    register_tool,
)
