"""
施工区域检测路由
"""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from services.image_service import process_single_image, process_batch_images
from services.video_service import process_video
from config import DEFAULT_CONF, DEFAULT_IOU, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS, MAX_BATCH_FILES

router = APIRouter(prefix="/api/construction", tags=["施工区域检测"])


def _check_image_ext(filename: str):
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in IMAGE_EXTENSIONS:
        raise HTTPException(400, f"不支持的图片格式: {ext}。支持: {IMAGE_EXTENSIONS}")


def _check_video_ext(filename: str):
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in VIDEO_EXTENSIONS:
        raise HTTPException(400, f"不支持的视频格式: {ext}。支持: {VIDEO_EXTENSIONS}")


@router.post("/detect", summary="单张图片检测")
async def detect_image(
    file: UploadFile = File(..., description="图片文件"),
    conf: float = Form(DEFAULT_CONF, description="置信度阈值"),
    iou: float = Form(DEFAULT_IOU, description="IoU 阈值"),
):
    """
    上传单张无人机航拍图片，检测施工区域并返回标注结果
    """
    _check_image_ext(file.filename)
    image_data = await file.read()

    try:
        result = process_single_image("construction", image_data, file.filename, conf, iou)
        return result
    except Exception as e:
        raise HTTPException(500, f"检测失败: {str(e)}")


@router.post("/detect-batch", summary="批量图片检测")
async def detect_batch(
    files: list[UploadFile] = File(..., description="多张图片文件（最多50张）"),
    conf: float = Form(DEFAULT_CONF, description="置信度阈值"),
    iou: float = Form(DEFAULT_IOU, description="IoU 阈值"),
):
    """
    上传多张图片，批量检测施工区域
    """
    if len(files) > MAX_BATCH_FILES:
        raise HTTPException(400, f"批量上传最多 {MAX_BATCH_FILES} 张图片")

    image_data_list = []
    for f in files:
        _check_image_ext(f.filename)
        image_data_list.append((await f.read(), f.filename))

    try:
        result = process_batch_images("construction", image_data_list, conf, iou)
        return result
    except Exception as e:
        raise HTTPException(500, f"批量检测失败: {str(e)}")


@router.post("/detect-video", summary="视频检测")
async def detect_video(
    file: UploadFile = File(..., description="视频文件（MP4/AVI/MOV，≤500MB）"),
    conf: float = Form(DEFAULT_CONF, description="置信度阈值"),
    iou: float = Form(DEFAULT_IOU, description="IoU 阈值"),
):
    """
    上传无人机航拍视频，逐帧检测施工区域并返回标注视频
    """
    _check_video_ext(file.filename)
    video_data = await file.read()

    try:
        result = process_video("construction", video_data, file.filename, conf, iou)
        return result
    except Exception as e:
        raise HTTPException(500, f"视频检测失败: {str(e)}")
