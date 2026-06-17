"""
标注绘制 — 完全手动绘制 bbox + mask，无静默异常
"""
import cv2
import numpy as np
from config import CLASS_COLORS, CLASS_HEX_COLORS


def draw_detections(
    image: np.ndarray,
    results: object,
    task: str,
    class_names: list[str],
) -> np.ndarray:
    """
    手动绘制：先画 bbox + label，再画 mask 半透明填充
    """
    annotated = image.copy()
    h, w = annotated.shape[:2]

    if results is None:
        return annotated

    colors = CLASS_COLORS.get(task, {})
    boxes = results.boxes
    masks = results.masks

    # ── Step 1: 绘制 bbox + label ──
    if boxes is not None:
        bboxes_data, confs_data, cls_data = _get_box_data(boxes)

        for i in range(len(bboxes_data)):
            x1, y1, x2, y2 = map(int, bboxes_data[i][:4])
            cls_id = int(cls_data[i]) if i < len(cls_data) else 0
            cls_name = class_names[cls_id] if cls_id < len(class_names) else "?"
            conf_val = float(confs_data[i]) if i < len(confs_data) else 0.0
            color = colors.get(cls_name, (0, 255, 0))

            # bbox rect
            thickness = max(2, int(min(h, w) / 400))
            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, thickness)

            # label
            label = f"{cls_name} {conf_val:.2f}"
            (_tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
            ly = max(y1 - th - 10, th + 6)
            overlay = annotated.copy()
            cv2.rectangle(overlay, (x1, ly - th - 6), (x1 + _tw + 12, ly + 6), color, -1)
            annotated = cv2.addWeighted(overlay, 0.75, annotated, 0.25, 0)
            cv2.putText(annotated, label, (x1 + 6, ly),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

    # ── Step 2: 绘制 mask 轮廓（仅轮廓线，不填充） ──
    if masks is not None:
        mask_arrays = _get_mask_arrays(masks, h, w, boxes)
        cls_data = _get_box_data(boxes)[2] if boxes is not None else []

        for i, mask_bin in enumerate(mask_arrays):
            cls_id = int(cls_data[i]) if i < len(cls_data) else 0
            cls_name = class_names[cls_id] if cls_id < len(class_names) else "?"
            color = colors.get(cls_name, (0, 255, 0))

            # Mask 轮廓线
            contours, _ = cv2.findContours(mask_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            # 白色外轮廓（醒目）
            cv2.drawContours(annotated, contours, -1, (255, 255, 255), 3)
            # 彩色内轮廓
            cv2.drawContours(annotated, contours, -1, color, max(3, int(min(h, w) / 200)))

    return annotated


def _get_box_data(boxes) -> tuple:
    """安全获取 bbox/conf/cls 数据"""
    b = boxes.xyxy.cpu().numpy() if hasattr(boxes.xyxy, "cpu") else np.array(boxes.xyxy)
    c = boxes.conf.cpu().numpy() if hasattr(boxes.conf, "cpu") else np.array(boxes.conf)
    cl = boxes.cls.cpu().numpy() if hasattr(boxes.cls, "cpu") else np.array(boxes.cls)
    return b, c, cl


def _get_mask_arrays(masks, h: int, w: int, boxes) -> list:
    """
    将所有格式的 mask 统一转换为 list of binary numpy arrays (h, w)
    """
    result = []

    # 先尝试 masks.data (tensor of shape [n, H, W])
    if hasattr(masks, "data") and masks.data is not None:
        md = masks.data
        if hasattr(md, "cpu"):
            md = md.cpu().numpy()
        else:
            md = np.array(md)

        for i in range(len(md)):
            m = md[i]
            if m.shape != (h, w):
                m = cv2.resize(m.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
            result.append((m > 0.5).astype(np.uint8))
        return result

    # 尝试 masks.xy (polygon format)
    if hasattr(masks, "xy") and masks.xy is not None:
        for poly in masks.xy:
            canvas = np.zeros((h, w), dtype=np.uint8)
            pts = poly.cpu().numpy() if hasattr(poly, "cpu") else np.array(poly)
            if len(pts) >= 3:
                cv2.fillPoly(canvas, [pts.astype(np.int32)], 1)
            result.append(canvas)
        return result

    return result


def extract_detection_data(results: object, task: str, class_names: list[str],
                           image_shape: tuple) -> list[dict]:
    """从 YOLO 结果提取结构化数据"""
    detections = []
    h, w = image_shape[:2]
    total_pixels = w * h
    hex_colors = CLASS_HEX_COLORS.get(task, {})

    if results is None or results.boxes is None:
        return detections

    boxes = results.boxes
    masks = results.masks
    b, c, cl = _get_box_data(boxes)

    for i in range(len(b)):
        x1, y1, x2, y2 = map(float, b[i][:4])
        cls_id = int(cl[i]) if i < len(cl) else 0
        cls_name = class_names[cls_id] if cls_id < len(class_names) else "?"
        conf = round(float(c[i]), 4) if i < len(c) else 0.0
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        bw, bh = x2 - x1, y2 - y1

        # 计算真实 mask 面积
        mask_area = bw * bh  # fallback = bbox area
        if masks is not None and hasattr(masks, "data") and masks.data is not None:
            md = masks.data
            raw = md[i]
            if hasattr(raw, "cpu"):
                raw = raw.cpu().numpy()
            if raw.shape != (h, w):
                raw = cv2.resize(raw.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
            mask_area = float(np.sum(raw > 0.5))

        area_pct = round(mask_area / total_pixels * 100, 2) if total_pixels > 0 else 0.0
        color = hex_colors.get(cls_name, "#00FF00")

        detections.append({
            "class_id": cls_id,
            "class_name": cls_name,
            "confidence": conf,
            "bbox": {"x1": round(x1, 1), "y1": round(y1, 1), "x2": round(x2, 1), "y2": round(y2, 1)},
            "bbox_xywh": {"x": round(cx, 1), "y": round(cy, 1), "w": round(bw, 1), "h": round(bh, 1)},
            "mask_area_pixels": round(mask_area, 1) if mask_area > 0 else None,
            "area_percent": area_pct if area_pct > 0 else None,
            "color": color,
        })

    return detections


def compute_statistics(detections: list[dict]) -> dict:
    if not detections:
        return {"total_detections": 0, "avg_confidence": 0.0, "class_distribution": {}}
    total = len(detections)
    avg_conf = round(sum(d["confidence"] for d in detections) / total, 4)
    cls_dist = {}
    for d in detections:
        cls_dist[d["class_name"]] = cls_dist.get(d["class_name"], 0) + 1
    return {"total_detections": total, "avg_confidence": avg_conf, "class_distribution": cls_dist}
