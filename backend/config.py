"""
全局配置
"""

from pathlib import Path

import torch

# 设备选择：有 GPU 用 GPU，没有就用 CPU
DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"

# 项目根目录（智能软件/）
BASE_DIR = Path(__file__).parent.parent

# 模型权重路径
MODEL_PATHS = {
    "construction": str(BASE_DIR / "construction_area" / "weights" / "best.pt"),
    "disaster": str(BASE_DIR / "natural_disaster" / "weights" / "best.pt"),
}

# YOLO 类别名称
CLASS_NAMES = {
    "construction": ["construction_area"],
    "disaster": [
        "landslide",
        "flood",
        "snow",
        "fire",
        "burnt_land",
        "debris_flow",
    ],
}

# 类别配色 (BGR for OpenCV)
CLASS_COLORS = {
    "construction": {
        "construction_area": (0, 230, 255),  # 金黄色
    },
    "disaster": {
        "landslide": (19, 69, 139),  # 棕色
        "flood": (255, 144, 30),  # 蓝色
        "snow": (250, 250, 255),  # 白色
        "fire": (0, 69, 255),  # 橙红
        "burnt_land": (105, 105, 105),  # 暗灰
        "debris_flow": (45, 82, 160),  # 赭色
    },
}

# 类别前端展示配色 (Hex)
CLASS_HEX_COLORS = {
    "construction": {
        "construction_area": "#FFD700",
    },
    "disaster": {
        "landslide": "#8B4513",
        "flood": "#1E90FF",
        "snow": "#FFFAFA",
        "fire": "#FF4500",
        "burnt_land": "#696969",
        "debris_flow": "#A0522D",
    },
}

# 推理默认参数
DEFAULT_CONF = 0.5
DEFAULT_IOU = 0.7
DEFAULT_IMGSZ = 640
DEFAULT_MAX_DET = 300

# 视频处理参数
VIDEO_FRAME_SKIP = 1  # 每 N 帧检测一次，1=每帧都检测
VIDEO_MAX_SIZE_MB = 500  # 最大视频大小
VIDEO_OUTPUT_FPS = 15  # 输出视频帧率

# 批量处理
MAX_BATCH_FILES = 50  # 批量上传最大文件数

# 上传目录
UPLOAD_DIR = BASE_DIR / "backend" / "uploads"
STATIC_DIR = BASE_DIR / "backend" / "static"

# 支持的文件类型
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".tif", ".webp"}
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}

# 确保目录存在
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
STATIC_DIR.mkdir(parents=True, exist_ok=True)

# ==================== LLM 配置 ====================
# Agent 工具调用的内部 API 地址
INTERNAL_API_BASE = "http://localhost:8000"

# 方式 1：Agnes AI API（OpenAI 兼容，推荐 — 无需本地 GPU）
AGNES_API_KEY = "your-agnes-api-key-here"
AGNES_BASE_URL = "https://apihub.agnes-ai.com/v1"
AGNES_MODEL = "agnes-2.0-flash"  # 根据你的实际模型名调整

# 方式 2：本地 Ollama（备选 — 需要 GPU 部署 Qwen3-VL）
OLLAMA_URL = "http://localhost:11434"
OLLAMA_MODEL = "qwen3-vl:4b"

# 通用参数
LLM_TIMEOUT = 120  # 秒

# 选择使用哪种 LLM 后端："agnes" 或 "ollama"
LLM_BACKEND = "ollama"  # "agnes" 或 "ollama"

# ==================== Redis 配置 ====================
REDIS_HOST = "localhost"
REDIS_PORT = 6379
REDIS_DB = 0
REDIS_PASSWORD = None
REDIS_POOL_SIZE = 10
REDIS_SESSION_TTL = 7200  # 会话 TTL（秒），默认 2 小时
