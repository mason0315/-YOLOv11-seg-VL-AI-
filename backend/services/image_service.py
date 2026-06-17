"""
图片处理服务 — 单图 + 批量
"""
from pathlib import Path
from services.detector import run_inference, run_inference_batch
from utils.image_utils import read_image_from_bytes, cv2_to_base64, get_image_size
from utils.annotation import draw_detections, extract_detection_data, compute_statistics
from models import model_manager
from config import DEFAULT_CONF, DEFAULT_IOU


def process_single_image(
    task: str,
    image_data: bytes,
    filename: str,
    conf: float = DEFAULT_CONF,
    iou: float = DEFAULT_IOU,
) -> dict:
    """
    处理单张图片检测

    Returns:
        dict 符合 DetectionResult schema
    """
    class_names = model_manager.class_names.get(task, [])
    image = read_image_from_bytes(image_data)
    image_size = get_image_size(image)

    # 推理
    result, inference_time_ms = run_inference(task, image, conf, iou)

    # 提取检测数据
    detections = extract_detection_data(result, task, class_names, image.shape)

    # 绘制标注
    annotated = draw_detections(image, result, task, class_names)
    annotated_b64 = cv2_to_base64(annotated)

    # 统计
    stats = compute_statistics(detections)

    return {
        "success": True,
        "task": task,
        "filename": filename,
        "image_size": image_size,
        "inference_time_ms": inference_time_ms,
        "detections": detections,
        "count": len(detections),
        "annotated_image_base64": annotated_b64,
        "statistics": stats,
    }


def process_batch_images(
    task: str,
    image_data_list: list[tuple],  # [(bytes, filename), ...]
    conf: float = DEFAULT_CONF,
    iou: float = DEFAULT_IOU,
) -> dict:
    """
    批量处理图片检测

    Returns:
        dict 符合 BatchResult schema
    """
    class_names = model_manager.class_names.get(task, [])
    results_list = []
    total_time = 0.0
    files_with = 0
    files_without = 0
    all_detections = []

    for image_data, filename in image_data_list:
        try:
            image = read_image_from_bytes(image_data)
            result, inf_time = run_inference(task, image, conf, iou)
            detections = extract_detection_data(result, task, class_names, image.shape)
            annotated = draw_detections(image, result, task, class_names)
            annotated_b64 = cv2_to_base64(annotated)
            stats = compute_statistics(detections)

            if detections:
                files_with += 1
            else:
                files_without += 1
            all_detections.extend(detections)

            results_list.append({
                "success": True,
                "task": task,
                "filename": filename,
                "image_size": get_image_size(image),
                "inference_time_ms": inf_time,
                "detections": detections,
                "count": len(detections),
                "annotated_image_base64": annotated_b64,
                "statistics": stats,
            })
            total_time += inf_time

        except Exception as e:
            results_list.append({
                "success": False,
                "task": task,
                "filename": filename,
                "inference_time_ms": 0,
                "detections": [],
                "count": 0,
                "error": str(e),
            })

    # 汇总统计
    total_dets = len(all_detections)
    avg_conf = round(sum(d["confidence"] for d in all_detections) / total_dets, 4) if total_dets > 0 else 0.0
    cls_dist = {}
    for d in all_detections:
        cls_dist[d["class_name"]] = cls_dist.get(d["class_name"], 0) + 1

    return {
        "success": True,
        "task": task,
        "total_files": len(image_data_list),
        "total_inference_time_ms": round(total_time, 1),
        "results": results_list,
        "aggregated_statistics": {
            "total_detections": total_dets,
            "avg_confidence": avg_conf,
            "class_distribution": cls_dist,
            "files_with_detections": files_with,
            "files_without_detections": files_without,
        },
    }
