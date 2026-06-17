"""
响应模型定义 — 所有 API 返回的 Pydantic 模型
"""
from typing import Optional
from pydantic import BaseModel


class BBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


class BBoxXYWH(BaseModel):
    x: float
    y: float
    w: float
    h: float


class ImageSize(BaseModel):
    width: int
    height: int


class DetectionItem(BaseModel):
    class_id: int
    class_name: str
    confidence: float
    bbox: BBox
    bbox_xywh: BBoxXYWH
    mask_points: Optional[list] = None
    mask_area_pixels: Optional[float] = None
    area_percent: Optional[float] = None
    color: str = "#FF4444"


class ClassDist(BaseModel):
    """类别分布"""
    data: dict  # e.g. {"flood": 3, "landslide": 5}


class Statistics(BaseModel):
    total_detections: int
    avg_confidence: float
    class_distribution: dict


class DetectionResult(BaseModel):
    success: bool
    task: str
    filename: str
    image_size: Optional[ImageSize] = None
    inference_time_ms: float
    detections: list[DetectionItem] = []
    count: int = 0
    annotated_image_base64: Optional[str] = None
    statistics: Optional[Statistics] = None


class BatchStatistics(BaseModel):
    total_detections: int
    avg_confidence: float
    class_distribution: dict
    files_with_detections: int
    files_without_detections: int


class BatchResult(BaseModel):
    success: bool
    task: str
    total_files: int
    total_inference_time_ms: float
    results: list[DetectionResult] = []
    aggregated_statistics: Optional[BatchStatistics] = None


class VideoInfo(BaseModel):
    duration_seconds: float
    total_frames: int
    fps: float
    width: int
    height: int


class PeakFrame(BaseModel):
    frame_number: int
    time_seconds: float
    detection_count: int


class VideoSummary(BaseModel):
    frames_processed: int
    frames_with_detections: int
    detection_rate: float
    total_detection_instances: int
    class_distribution: dict
    peak_frame: Optional[PeakFrame] = None


class FrameDetection(BaseModel):
    class_id: int
    class_name: str
    confidence: float
    bbox: BBox


class FrameDetail(BaseModel):
    frame_number: int
    time_seconds: float
    detections: list[FrameDetection] = []


class VideoResult(BaseModel):
    success: bool
    task: str
    filename: str
    video_info: Optional[VideoInfo] = None
    annotated_video_url: Optional[str] = None
    inference_time_ms: float
    summary: Optional[VideoSummary] = None
    frame_details: list[FrameDetail] = []


class HealthResponse(BaseModel):
    status: str
    models: dict
    gpu_available: bool


class ModelInfoResponse(BaseModel):
    task: str
    loaded: bool
    num_classes: int
    class_names: list[str]
    load_time_seconds: float


class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    detail: Optional[str] = None
