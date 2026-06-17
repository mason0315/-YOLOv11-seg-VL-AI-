"""
图像工具 — 图片编解码、base64 转换、resize
"""
import base64
import io
from pathlib import Path
from typing import Optional
import cv2
import numpy as np
from PIL import Image


def pil_to_cv2(pil_image: Image.Image) -> np.ndarray:
    """PIL Image → OpenCV BGR"""
    rgb = np.array(pil_image.convert("RGB"))
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def cv2_to_pil(cv2_image: np.ndarray) -> Image.Image:
    """OpenCV BGR → PIL Image"""
    rgb = cv2.cvtColor(cv2_image, cv2.COLOR_BGR2RGB)
    return Image.fromarray(rgb)


def cv2_to_base64(cv2_image: np.ndarray, quality: int = 92) -> str:
    """OpenCV 图像 → base64 data URI (PNG 无损)"""
    pil_img = cv2_to_pil(cv2_image)
    return pil_to_base64(pil_img)


def pil_to_base64(pil_image: Image.Image) -> str:
    """PIL Image → base64 data URI (PNG 无损格式)"""
    buf = io.BytesIO()
    pil_image.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def read_image(image_path: str) -> np.ndarray:
    """读取图片文件 → OpenCV BGR"""
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"无法读取图片: {image_path}")
    return img


def read_image_from_bytes(data: bytes) -> np.ndarray:
    """从 bytes 读取图片 → OpenCV BGR"""
    nparr = np.frombuffer(data, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("无法解码图片数据")
    return img


def get_image_size(image: np.ndarray) -> dict:
    """获取图像尺寸"""
    h, w = image.shape[:2]
    return {"width": w, "height": h}


def save_image(image: np.ndarray, output_path: str) -> str:
    """保存图片到指定路径"""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(output_path, image)
    return output_path


def compute_mask_area(mask_points: np.ndarray) -> float:
    """计算多边形 mask 的像素面积"""
    if mask_points is None or len(mask_points) < 3:
        return 0.0
    area = cv2.contourArea(mask_points.astype(np.float32))
    return float(abs(area))
