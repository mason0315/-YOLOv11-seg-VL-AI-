"""
FastAPI 主入口 — 应用启动、CORS、路由注册
"""

from pathlib import Path

import torch
from config import CLASS_HEX_COLORS, CLASS_NAMES, STATIC_DIR
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from models import model_manager
from routers.agent import router as agent_router
from routers.construction import router as construction_router
from routers.disaster import router as disaster_router
from routers.llm import router as llm_router
from routers.ws import router as ws_router

# 创建 FastAPI 应用
app = FastAPI(
    title="遥感图像智能检测系统",
    description="""
## 🛰️ 基于 YOLOv11-seg 的遥感图像目标检测与语义分割 API

### 支持功能
- **🏗️ 施工区域检测** — 识别无人机航拍图像中的施工区域（1 类）
- **🌪️ 自然灾害检测** — 识别滑坡、洪水、雪灾、火灾、火烧迹地、泥石流（6 类）

### 每种任务支持
- 单张图片检测
- 批量图片检测
- 视频检测

### 模型信息
- 施工区域: YOLO11m-seg (mAP50: 0.95, 300 epochs)
- 自然灾害: YOLO11l-seg (6 类多分类, 300 epochs)
    """,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — 允许前端访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(agent_router)
app.include_router(construction_router)
app.include_router(disaster_router)
app.include_router(llm_router)
app.include_router(ws_router)

# 静态文件服务（处理后的视频/图片下载）
app.mount("/api/download", StaticFiles(directory=str(STATIC_DIR)), name="download")


# ==================== 通用 API ====================


@app.get("/api/health", tags=["系统"], summary="健康检查")
async def health_check():
    """返回模型加载状态和系统信息 - 热重载测试"""
    model_info = model_manager.get_all_info()
    return {
        "status": "ok",
        "models": model_info,
        "gpu_available": torch.cuda.is_available(),
        "gpu_name": torch.cuda.get_device_name(0)
        if torch.cuda.is_available()
        else None,
    }


@app.get("/api/model-info/{task}", tags=["系统"], summary="模型信息")
async def get_model_info(task: str):
    """获取指定任务的模型详细信息"""
    if task not in ("construction", "disaster"):
        return {"error": f"未知任务: {task}", "available": ["construction", "disaster"]}

    model = model_manager.models.get(task)
    return {
        "task": task,
        "loaded": model is not None,
        "num_classes": len(CLASS_NAMES.get(task, [])),
        "class_names": CLASS_NAMES.get(task, []),
        "class_colors": CLASS_HEX_COLORS.get(task, {}),
        "load_time_seconds": model_manager.load_times.get(task, 0),
    }
