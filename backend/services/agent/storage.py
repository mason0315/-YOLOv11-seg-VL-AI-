"""
本地文件存储 — 图片数据按需读写

解决 LangGraph 状态传递中大 base64 字符串损坏的问题。
State 中只存 `image_ref`（文件路径），工具执行前按需读取并编码。
"""

import base64
import os
import uuid
from typing import Optional

# 存储目录
STORAGE_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads"
)
os.makedirs(STORAGE_DIR, exist_ok=True)


def save_image(data: bytes, filename: str = "") -> str:
    """
    将图片二进制数据保存为本地文件。

    Args:
        data: 图片二进制数据
        filename: 原始文件名（可选，用于推断扩展名）

    Returns:
        image_ref: 文件相对路径（如 "a1b2c3.jpg"），可用于 state 传递
    """
    ext = ".jpg"
    if filename:
        _, ext = os.path.splitext(filename)
        if not ext:
            ext = ".jpg"
    ref = f"{uuid.uuid4().hex}{ext}"
    dest = os.path.join(STORAGE_DIR, ref)
    with open(dest, "wb") as f:
        f.write(data)
    return ref


def resolve_image_base64(image_ref: str) -> Optional[str]:
    """
    根据 image_ref 读取图片文件并返回 base64 编码。

    支持：
    - 相对路径（uploads/ 目录下）
    - 绝对路径

    Args:
        image_ref: 文件引用（相对或绝对路径）

    Returns:
        base64 编码的图片数据，文件不存在返回 None
    """
    if not image_ref:
        return None

    # 1. 相对路径 → uploads 目录
    local_path = os.path.join(STORAGE_DIR, image_ref)
    if os.path.isfile(local_path):
        with open(local_path, "rb") as f:
            return base64.b64encode(f.read()).decode()

    # 2. 绝对路径
    if os.path.isfile(image_ref):
        with open(image_ref, "rb") as f:
            return base64.b64encode(f.read()).decode()

    return None


def resolve_image_bytes(image_ref: str) -> Optional[bytes]:
    """根据 image_ref 读取图片文件并返回原始 bytes"""
    if not image_ref:
        return None

    local_path = os.path.join(STORAGE_DIR, image_ref)
    if os.path.isfile(local_path):
        with open(local_path, "rb") as f:
            return f.read()

    if os.path.isfile(image_ref):
        with open(image_ref, "rb") as f:
            return f.read()

    return None


def delete_image(image_ref: str) -> bool:
    """删除本地图片文件"""
    if not image_ref:
        return False
    local_path = os.path.join(STORAGE_DIR, image_ref)
    if os.path.isfile(local_path):
        os.remove(local_path)
        return True
    if os.path.isfile(image_ref):
        os.remove(image_ref)
        return True
    return False


def save_image_from_base64(b64: str, filename: str = "") -> str:
    """
    将 base64 编码的图片保存为本地文件。

    Args:
        b64: base64 编码的图片数据
        filename: 原始文件名（可选）

    Returns:
        image_ref: 文件相对路径
    """
    raw = b64.split(",", 1)[-1] if b64.startswith("data:") else b64
    data = base64.b64decode(raw)
    return save_image(data, filename)
