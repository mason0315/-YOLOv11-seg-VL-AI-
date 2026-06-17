"""
核心检测服务 — 封装 YOLO 推理
"""

import time

import numpy as np
from config import DEFAULT_CONF, DEFAULT_IMGSZ, DEFAULT_IOU, DEFAULT_MAX_DET, DEVICE
from models import model_manager
from ultralytics import YOLO


def run_inference(
    task: str,
    image: np.ndarray,
    conf: float = DEFAULT_CONF,
    iou: float = DEFAULT_IOU,
    imgsz: int = DEFAULT_IMGSZ,
) -> tuple:
    """
    对单张图片执行 YOLO 推理

    Args:
        task: 任务名 ("construction" | "disaster")
        image: BGR 图像 (numpy array)
        conf: 置信度阈值
        iou: IoU 阈值
        imgsz: 输入尺寸

    Returns:
        (results, inference_time_ms)
    """
    model = model_manager.get_model(task)
    if model is None:
        raise RuntimeError(f"模型 [{task}] 未加载")

    t0 = time.time()
    results = model(
        image,
        conf=conf,
        iou=iou,
        imgsz=imgsz,
        device=DEVICE,
        retina_masks=True,
        agnostic_nms=False,
        max_det=DEFAULT_MAX_DET,
        verbose=False,
    )
    elapsed = (time.time() - t0) * 1000

    # 取第一个结果（单张图片）
    result = results[0] if len(results) > 0 else None
    return result, round(elapsed, 1)


def run_inference_batch(
    task: str,
    images: list[np.ndarray],
    conf: float = DEFAULT_CONF,
    iou: float = DEFAULT_IOU,
) -> list[tuple]:
    """
    批量推理

    Returns:
        list of (result, inference_time_ms)
    """
    model = model_manager.get_model(task)
    if model is None:
        raise RuntimeError(f"模型 [{task}] 未加载")

    results_list = []
    for image in images:
        t0 = time.time()
        results = model(
            image,
            conf=conf,
            iou=iou,
            imgsz=DEFAULT_IMGSZ,
            device=DEVICE,
            retina_masks=True,
            agnostic_nms=False,
            max_det=DEFAULT_MAX_DET,
            verbose=False,
        )
        elapsed = (time.time() - t0) * 1000
        result = results[0] if len(results) > 0 else None
        results_list.append((result, round(elapsed, 1)))

    return results_list
