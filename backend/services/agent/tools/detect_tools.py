"""
检测工具：detect_image, detect_video
"""

import base64
import mimetypes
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

TOOL_DETECT_IMAGE = {
    "name": "detect_image",
    "description": "对遥感图像进行实例分割。支持施工区域（construction）和自然灾害（disaster）两种任务类型。返回检测框列表、置信度、Mask 面积及标注图 URL。",
    "parameters": {
        "image_base64": {
            "type": "string",
            "description": "图片 base64 编码（最大 10MB）",
        },
        "task": {"type": "string", "enum": ["construction", "disaster"]},
        "conf_threshold": {
            "type": "number",
            "default": 0.25,
            "minimum": 0.1,
            "maximum": 0.9,
        },
        "iou_threshold": {"type": "number", "default": 0.45},
    },
    "returns": {
        "detections": [
            {
                "class": "str",
                "confidence": "float",
                "mask_area": "int",
                "bbox": "[x,y,w,h]",
            }
        ],
        "annotated_image_url": "str",
        "total_count": "int",
        "class_distribution": "{str: int}",
    },
}


def _decode_base64_to_bytes(b64: str) -> tuple[bytes, str]:
    """
    将 base64 字符串解码为字节流，同时生成一个文件名。
    支持 data:image/...;base64, 前缀格式和纯 base64 格式。
    """
    raw = b64.split(",", 1)[-1] if b64.startswith("data:") else b64
    data = base64.b64decode(raw)
    # 用一个固定文件名，因为内部 API 只关心文件内容，不关心名字
    return data, "image.jpg"


async def detect_image_tool(
    image_base64: str,
    task: str,
    conf_threshold: float = 0.25,
    iou_threshold: float = 0.45,
) -> dict:
    """
    调用现有的 /api/{task}/detect 接口进行实例分割。

    Args:
        image_base64: 图片的 base64 编码
        task: 'construction' 或 'disaster'
        conf_threshold: 置信度阈值（0.1~0.9），默认 0.25
        iou_threshold: IoU 阈值，默认 0.45

    Returns:
        包含检测结果、标注图和统计信息的字典
    """
    # 1. 校验参数
    if task not in ("construction", "disaster"):
        return {
            "error": f"无效的任务类型: {task}，仅支持 construction/disaster",
            "detections": [],
            "total_count": 0,
        }

    try:
        # 2. 解码 base64 → bytes
        image_bytes, filename = _decode_base64_to_bytes(image_base64)
    except Exception as e:
        return {"error": f"图片解码失败: {str(e)}", "detections": [], "total_count": 0}

    # 3. 构造 multipart 表单数据（与现有 API 的 UploadFile 格式一致）
    files = {"file": (filename, image_bytes, "image/jpeg")}
    data = {"conf": conf_threshold, "iou": iou_threshold}

    endpoint = f"{INTERNAL_API_BASE}/api/{task}/detect"

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(30.0, connect=5.0)
        ) as client:
            resp = await client.post(endpoint, files=files, data=data)

        if resp.status_code != 200:
            return {
                "error": f"检测接口返回 {resp.status_code}: {resp.text[:200]}",
                "detections": [],
                "total_count": 0,
            }

        result = resp.json()

        # 4. 标准化输出格式
        return {
            "detections": result.get("detections", []),
            "annotated_image_url": result.get("annotated_image_base64", ""),
            "total_count": result.get("count", 0),
            "class_distribution": result.get("statistics", {}).get(
                "class_distribution", {}
            ),
            "image_size": result.get("image_size", ""),
            "inference_time_ms": result.get("inference_time_ms", 0),
            "raw": result,  # 保留完整原始结果供后续使用
        }

    except httpx.TimeoutException:
        return {"error": "检测请求超时（30s）", "detections": [], "total_count": 0}
    except httpx.RequestError as e:
        return {"error": f"检测请求失败: {str(e)}", "detections": [], "total_count": 0}


# ── 视频检测 ──────────────────────────────────────────────────

TOOL_DETECT_VIDEO = {
    "name": "detect_video",
    "description": (
        "对遥感视频进行逐帧实例分割。支持施工区域和自然灾害两种任务类型。"
        "返回每帧检测结果、标注视频 URL、预览帧序列和统计摘要。"
    ),
    "parameters": {
        "video_base64": {
            "type": "string",
            "description": "视频 base64 编码（MP4/AVI/MOV，≤500MB）",
        },
        "task": {
            "type": "string",
            "enum": ["construction", "disaster"],
            "description": "任务类型",
        },
        "conf_threshold": {
            "type": "number",
            "default": 0.25,
            "minimum": 0.1,
            "maximum": 0.9,
            "description": "置信度阈值",
        },
        "iou_threshold": {
            "type": "number",
            "default": 0.45,
            "description": "IoU 阈值",
        },
    },
    "returns": {
        "success": "bool",
        "video_info": {
            "duration_seconds": "float",
            "total_frames": "int",
            "fps": "float",
            "width": "int",
            "height": "int",
        },
        "annotated_video_url": "str",
        "preview_frames": "[frame_number, time_seconds, base64]",
        "summary": {
            "frames_processed": "int",
            "frames_with_detections": "int",
            "detection_rate": "float",
            "total_detection_instances": "int",
            "class_distribution": "{class: count}",
            "peak_frame": "{frame_number, detection_count}",
        },
        "frame_details": "[frame_number, time_seconds, detections[]]",
        "inference_time_ms": "float",
    },
}


def _video_content_type(filename: str) -> str:
    """根据文件名推断 MIME 类型"""
    ct, _ = mimetypes.guess_type(filename)
    return ct or "video/mp4"


async def detect_video_tool(
    video_base64: str,
    task: str,
    conf_threshold: float = 0.25,
    iou_threshold: float = 0.45,
) -> dict:
    """
    调用 /api/{task}/detect-video 接口进行视频检测。

    Args:
        video_base64: 视频的 base64 编码
        task: 'construction' 或 'disaster'
        conf_threshold: 置信度阈值（0.1~0.9），默认 0.25
        iou_threshold: IoU 阈值，默认 0.45

    Returns:
        {success, video_info, summary, frame_details, preview_frames, ...}
        超时/异常时返回首帧检测结果作为降级。
    """
    # 1. 校验参数
    if task not in ("construction", "disaster"):
        return {
            "success": False,
            "error": f"无效的任务类型: {task}，仅支持 construction/disaster",
        }

    if not video_base64:
        return {
            "success": False,
            "error": "缺少 video_base64",
        }

    try:
        video_bytes = base64.b64decode(video_base64)
    except Exception as e:
        return {
            "success": False,
            "error": f"视频解码失败: {str(e)}",
        }

    # 3. 构造 multipart 表单
    filename = "video_input.mp4"
    files = {"file": (filename, video_bytes, _video_content_type(filename))}
    data = {"conf": conf_threshold, "iou": iou_threshold}

    endpoint = f"{INTERNAL_API_BASE}/api/{task}/detect-video"

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(300.0, connect=10.0)
        ) as client:
            resp = await client.post(endpoint, files=files, data=data)

        if resp.status_code != 200:
            return {
                "success": False,
                "error": f"视频检测接口返回 {resp.status_code}: {resp.text[:200]}",
            }

        result = resp.json()
        result["success"] = True
        return result

    except httpx.TimeoutException:
        return {
            "success": False,
            "error": "视频检测超时（300s）",
            "note": "视频处理耗时较长，建议降低视频分辨率或使用图片检测",
        }
    except httpx.RequestError as e:
        return {
            "success": False,
            "error": f"视频检测请求失败: {str(e)}",
        }


def register():
    register_tool(
        Tool(name="detect_image", func=detect_image_tool, schema=TOOL_DETECT_IMAGE)
    )
    register_tool(
        Tool(name="detect_video", func=detect_video_tool, schema=TOOL_DETECT_VIDEO)
    )
