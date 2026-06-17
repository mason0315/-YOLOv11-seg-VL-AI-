"""
模型管理器 — 单例模式，启动时加载两个 YOLO 模型到内存
"""

import threading
import time
from pathlib import Path

from config import CLASS_NAMES, DEVICE, MODEL_PATHS
from ultralytics import YOLO


class ModelManager:
    """线程安全的单例模型管理器"""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        self.models = {}
        self.class_names = CLASS_NAMES
        self.load_times = {}
        self._load_all_models()
        self._initialized = True

    def _load_all_models(self):
        """加载所有模型"""
        for task, path_str in MODEL_PATHS.items():
            model_path = Path(path_str)
            if not model_path.exists():
                print(f"⚠️  警告: 模型文件不存在: {model_path}")
                self.models[task] = None
                self.load_times[task] = 0
                continue

            t0 = time.time()
            try:
                self.models[task] = YOLO(str(model_path)).to(DEVICE)
                elapsed = time.time() - t0
                self.load_times[task] = round(elapsed, 2)
                model_info = self._get_model_info(task)
                print(
                    f"✅ 模型加载成功 [{task}]: {model_path.name} "
                    f"({elapsed:.1f}s) | 类别: {model_info['num_classes']}"
                )
            except Exception as e:
                print(f"❌ 模型加载失败 [{task}]: {e}")
                self.models[task] = None
                self.load_times[task] = 0

    def get_model(self, task: str) -> YOLO:
        """获取指定任务的模型"""
        model = self.models.get(task)
        if model is None:
            raise RuntimeError(f"模型 [{task}] 未加载或加载失败")
        return model

    def _get_model_info(self, task: str) -> dict:
        """获取模型信息"""
        model = self.models.get(task)
        if model is None:
            return {"loaded": False, "num_classes": 0, "class_names": []}

        return {
            "loaded": True,
            "num_classes": len(self.class_names.get(task, [])),
            "class_names": self.class_names.get(task, []),
            "load_time_seconds": self.load_times.get(task, 0),
        }

    def get_all_info(self) -> dict:
        """获取所有模型的状态信息"""
        info = {}
        for task in MODEL_PATHS:
            info[task] = self._get_model_info(task)
        return info


# 全局单例
model_manager = ModelManager()
