"""
视频处理服务 — 逐帧检测、标注、合成 + base64 帧序列
"""
import base64
import time
import uuid
from pathlib import Path
import cv2
import numpy as np
from services.detector import run_inference
from utils.annotation import draw_detections, extract_detection_data
from models import model_manager
from config import (
    DEFAULT_CONF, DEFAULT_IOU, VIDEO_FRAME_SKIP,
    VIDEO_OUTPUT_FPS, STATIC_DIR, UPLOAD_DIR,
)

MAX_PREVIEW_FRAMES = 300
PREVIEW_QUALITY = 85       # 提高质量保证 mask 轮廓清晰


def _frame_to_base64(frame: np.ndarray, quality: int = PREVIEW_QUALITY) -> str:
    """OpenCV BGR → base64 JPEG data URI"""
    _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode()


def _open_video_writer(path_stem: str, fps: float, w: int, h: int):
    """尝试打开视频编码器，返回 (writer, filename) 或 (None, None)"""
    for codec in ["avc1", "H264", "h264", "mp4v", "XVID"]:
        fourcc = cv2.VideoWriter_fourcc(*codec)
        ext = ".mp4" if codec != "XVID" else ".avi"
        full = str(Path(path_stem).with_suffix(ext))
        wr = cv2.VideoWriter(full, fourcc, fps, (w, h))
        if wr.isOpened():
            return wr, Path(full).name
    return None, None


def process_video(
    task: str,
    video_data: bytes,
    filename: str,
    conf: float = DEFAULT_CONF,
    iou: float = DEFAULT_IOU,
) -> dict:
    """
    视频检测 → 逐帧标注 → 输出帧序列 + 视频文件
    """
    class_names = model_manager.class_names.get(task, [])

    temp_name = f"{uuid.uuid4().hex}_{filename}"
    temp_path = UPLOAD_DIR / temp_name
    temp_path.write_bytes(video_data)

    output_id = uuid.uuid4().hex
    video_writer = None
    video_filename = None

    try:
        cap = cv2.VideoCapture(str(temp_path))
        if not cap.isOpened():
            raise ValueError(f"无法打开视频文件: {filename}")

        orig_fps = cap.get(cv2.CAP_PROP_FPS)
        if orig_fps <= 0:
            orig_fps = 30.0
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration = total_frames / orig_fps if orig_fps > 0 else 0

        # 提前打开视频编码器（边检测边写入，避免内存堆积）
        output_fps = min(VIDEO_OUTPUT_FPS, orig_fps)
        video_writer, video_filename = _open_video_writer(
            str(STATIC_DIR / f"{output_id}_annotated"), output_fps, width, height,
        )

        # 采样间隔
        effective = max(1, total_frames // VIDEO_FRAME_SKIP)
        sample_step = max(1, effective // MAX_PREVIEW_FRAMES)

        preview_frames = []
        frame_details = []
        frames_with_detections = 0
        total_detection_instances = 0
        all_class_counts = {}
        peak_frame = None
        max_dets_in_frame = 0
        sample_counter = 0

        t0 = time.time()
        frame_idx = 0
        last_result = None
        last_detections = []

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # 检测 + 标注
            if frame_idx % VIDEO_FRAME_SKIP == 0:
                last_result, _ = run_inference(task, frame, conf, iou)
                last_detections = extract_detection_data(last_result, task, class_names, frame.shape)
                annotated = draw_detections(frame, last_result, task, class_names)
            else:
                annotated = draw_detections(frame, last_result, task, class_names)

            # 边检测边写入视频（不存内存）
            if video_writer:
                video_writer.write(annotated)

            # 采样预览帧
            sample_counter += 1
            if sample_counter >= sample_step and len(preview_frames) < MAX_PREVIEW_FRAMES:
                sample_counter = 0
                preview_frames.append({
                    "frame_number": frame_idx,
                    "time_seconds": round(frame_idx / orig_fps, 1),
                    "base64": _frame_to_base64(annotated),
                })

            # 记录检测详情
            if last_detections:
                frames_with_detections += 1
                total_detection_instances += len(last_detections)

                time_sec = round(frame_idx / orig_fps, 1)
                frame_details.append({
                    "frame_number": frame_idx,
                    "time_seconds": time_sec,
                    "detections": [
                        {"class_id": d["class_id"], "class_name": d["class_name"],
                         "confidence": d["confidence"], "bbox": d["bbox"]}
                        for d in last_detections
                    ],
                })

                for d in last_detections:
                    all_class_counts[d["class_name"]] = all_class_counts.get(d["class_name"], 0) + 1

                if len(last_detections) > max_dets_in_frame:
                    max_dets_in_frame = len(last_detections)
                    peak_frame = {
                        "frame_number": frame_idx,
                        "time_seconds": time_sec,
                        "detection_count": len(last_detections),
                    }

            frame_idx += 1

        cap.release()
        if video_writer:
            video_writer.release()
        total_elapsed = (time.time() - t0) * 1000

        video_url = f"/api/download/{video_filename}" if video_filename else None
        detection_rate = round(frames_with_detections / frame_idx * 100, 2) if frame_idx > 0 else 0

        return {
            "success": True,
            "task": task,
            "filename": filename,
            "video_info": {
                "duration_seconds": round(duration, 1),
                "total_frames": frame_idx,
                "fps": round(orig_fps, 1),
                "width": width,
                "height": height,
            },
            "annotated_video_url": video_url,
            "preview_frames": preview_frames,
            "preview_fps": round(orig_fps / sample_step, 1),
            "inference_time_ms": round(total_elapsed, 1),
            "summary": {
                "frames_processed": frame_idx,
                "frames_with_detections": frames_with_detections,
                "detection_rate": detection_rate,
                "total_detection_instances": total_detection_instances,
                "class_distribution": all_class_counts,
                "peak_frame": peak_frame,
            },
            "frame_details": frame_details[:200],
        }

    except Exception:
        if video_writer:
            try: video_writer.release()
            except Exception: pass
        if video_filename:
            p = STATIC_DIR / video_filename
            if p.exists():
                try: p.unlink()
                except Exception: pass
        raise
    finally:
        if temp_path.exists():
            try: temp_path.unlink()
            except Exception: pass
