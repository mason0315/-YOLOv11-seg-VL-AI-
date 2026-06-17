"""
计算工具：calculate_area

纯本地计算，不需要外部 API。
接收检测结果列表，统计 Mask 像素面积，可选换算为平方米/亩/平方公里。
"""

import os
import sys

# 确保相对导入在包环境下正常，独立运行时有 fallback
try:
    from . import Tool, register_tool
except ImportError:
    # 作为独立脚本运行时
    _tools_dir = os.path.dirname(os.path.abspath(__file__))
    _backend_dir = os.path.dirname(os.path.dirname(_tools_dir))
    if _backend_dir not in sys.path:
        sys.path.insert(0, _backend_dir)
    from services.agent.tools import Tool, register_tool

TOOL_CALCULATE_AREA = {
    "name": "calculate_area",
    "description": "计算检测目标的像素面积，可选换算为平方米（m²）/亩/平方公里（km²）。"
    "从 detect_image 的检测结果中提取 mask_area_pixels，累加后按 GSD 换算。",
    "parameters": {
        "detection_results": {
            "type": "array",
            "description": "detect_image 工具返回的 detections 列表，每项应包含 mask_area_pixels 和 class_name",
        },
        "pixel_size_m": {
            "type": "number",
            "default": 0.5,
            "description": "每像素代表的真实米数（地面采样距离 GSD），常见卫星影像为 0.5~10m",
        },
        "coordinate_system": {
            "type": "string",
            "enum": ["pixel", "geographic"],
            "default": "pixel",
            "description": "pixel → 仅返回像素面积；geographic → 按 GSD 换算为 m²/亩/km²",
        },
    },
    "returns": {
        "total_pixel_area": "int",
        "per_class_pixel_area": "{class_name: area}",
        "area_m2": "float (仅 geographic 模式)",
        "area_mu": "float (仅 geographic 模式)",
        "area_km2": "float (仅 geographic 模式)",
        "unit": "str",
    },
}


async def calculate_area_tool(
    detection_results: list[dict] = None,
    pixel_size_m: float = 0.5,
    coordinate_system: str = "pixel",
) -> dict:
    """
    累加检测结果的 Mask 像素面积，可选换算为真实地理面积。

    Args:
        detection_results: detect_image 返回的 detections 列表
        pixel_size_m: 每个像素代表几米（地面采样距离 GSD）
        coordinate_system: 'pixel' 仅像素面积, 'geographic' 换算真���面积

    Returns:
        包含总面积、各类别面积、可选换算结果的字典
    """
    # ── 1. 校验参数 ──
    if not detection_results or not isinstance(detection_results, list):
        return {"error": "缺少 detection_results 或格式错误", "total_pixel_area": 0}

    # ── 2. 提取并累加像素面积 ──
    total = 0
    per_class = {}

    for det in detection_results:
        # mask_area_pixels 是每个检测的像素数
        pixel_area = det.get("mask_area_pixels", 0)
        if pixel_area is None:
            pixel_area = 0
        pixel_area = float(pixel_area)

        total += pixel_area

        # 按类别统计
        cls = det.get("class_name", "unknown")
        per_class[cls] = per_class.get(cls, 0.0) + pixel_area

    # 四舍五入取整
    total_pixel = round(total)
    per_class_rounded = {k: round(v) for k, v in per_class.items()}

    result = {
        "total_pixel_area": total_pixel,
        "per_class_pixel_area": per_class_rounded,
        "num_detections": len(detection_results),
    }

    # ── 3. geographic 模式：换算为真实面积 ──
    if coordinate_system == "geographic":
        if pixel_size_m <= 0:
            pixel_size_m = 0.5  # 非法值回退

        area_m2 = total * (pixel_size_m**2)  # 平方米
        area_mu = area_m2 / 666.67  # 亩 (1 亩 ≈ 666.67 m²)
        area_km2 = area_m2 / 1_000_000  # 平方公里

        result.update(
            {
                "area_m2": round(area_m2, 2),
                "area_mu": round(area_mu, 2),
                "area_km2": round(area_km2, 4),
                "pixel_size_m": pixel_size_m,
                "unit": "geographic (m² / mu / km²)",
            }
        )
    else:
        result["unit"] = "pixel"

    return result


def register():
    register_tool(
        Tool(
            name="calculate_area", func=calculate_area_tool, schema=TOOL_CALCULATE_AREA
        )
    )
