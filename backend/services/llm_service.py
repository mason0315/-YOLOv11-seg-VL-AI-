"""
AI 分析服务 — 标注合理性分析 + 风险分析 + 交互问答
"""

import base64
import io
import json

import httpx
from config import (
    AGNES_API_KEY,
    AGNES_BASE_URL,
    AGNES_MODEL,
    LLM_BACKEND,
    LLM_TIMEOUT,
    OLLAMA_MODEL,
    OLLAMA_URL,
)
from PIL import Image

from services.llm_prompts import (
    ANNOTATION_QUALITY_PROMPT,
    CHAT_PROMPT,
    EXECUTOR_PROMPT,
    REVIEWER_PROMPT,
    RISK_ANALYSIS_PROMPT,
    RISK_DOMAIN,
    TASK_DESCRIPTIONS,
    THINKER_PROMPT,
)

MAX_IMAGE_SIZE = 1024
JPEG_QUALITY = 75


def _fill(template: str, **kwargs) -> str:
    """安全的模板填充，用 str.replace 避免 JSON {} 与 format 冲突"""
    for k, v in kwargs.items():
        template = template.replace("{" + k + "}", str(v))
    return template


def _optimize_image(b64: str) -> str:
    """压缩图片：缩放到 1024px + JPEG"""
    try:
        raw = b64.split(",", 1)[-1] if b64.startswith("data:") else b64
        img = Image.open(io.BytesIO(base64.b64decode(raw)))
        w, h = img.size
        if max(w, h) > MAX_IMAGE_SIZE:
            ratio = MAX_IMAGE_SIZE / max(w, h)
            img = img.resize((int(w * ratio), int(h * ratio)), Image.LANCZOS)
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=JPEG_QUALITY)
        return base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return b64.split(",", 1)[-1] if b64.startswith("data:") else b64


async def _call_ollama(
    prompt: str,
    image_b64: str | None = None,
    system_message: str | None = None,
    temperature: float = 0.3,
) -> str:
    """底层调用 Ollama

    支持 system message 和 temperature 参数，与 _call_agnes_api 接口对齐。
    """
    body = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": temperature, "num_ctx": 8192},
        "keep_alive": "5m",
    }
    if system_message:
        body["system"] = system_message
    if image_b64:
        body["images"] = [_optimize_image(image_b64)]

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(LLM_TIMEOUT, connect=10)
    ) as client:
        resp = await client.post(f"{OLLAMA_URL}/api/generate", json=body)
        if resp.status_code != 200:
            raise RuntimeError(f"Ollama {resp.status_code}: {resp.text[:300]}")
        return resp.json().get("response", "").strip()


async def _call_agnes_api(
    prompt: str,
    image_b64: str | None = None,
    system_message: str | None = None,
    temperature: float = 0.3,
) -> str:
    """
    底层调用 Agnes AI API（OpenAI 兼容格式）。

    支持多模态（图片+文本）：
    - 有 image_b64 → 发送 vision 格式
    - 无 image_b64 → 发送纯文本格式
    """
    messages = []
    if system_message:
        messages.append({"role": "system", "content": system_message})

    # 构建用户消息（支持图文混合）
    if image_b64:
        # 多模态格式：image_url
        raw_b64 = (
            image_b64.split(",", 1)[-1] if image_b64.startswith("data:") else image_b64
        )
        optimized_b64 = _optimize_image(image_b64)
        messages.append(
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{optimized_b64}"},
                    },
                ],
            }
        )
    else:
        messages.append({"role": "user", "content": prompt})

    body = {
        "model": AGNES_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": 8192,
        "stream": False,
    }

    headers = {
        "Authorization": f"Bearer {AGNES_API_KEY}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(LLM_TIMEOUT, connect=10)
    ) as client:
        resp = await client.post(
            f"{AGNES_BASE_URL}/chat/completions", json=body, headers=headers
        )
        if resp.status_code != 200:
            raise RuntimeError(f"Agnes API {resp.status_code}: {resp.text[:300]}")
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


def _parse_json(text: str) -> dict:
    """从 LLM 输出提取 JSON"""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:]) if lines[0].startswith("```") else text
        if text.endswith("```"):
            text = text[:-3]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            return json.loads(text[start : end + 1])
        return {"raw": text}


async def analyze_annotation_quality(
    image_b64: str, detection_data: list[dict], task: str
) -> dict:
    """标注合理性分析：漏标、误标、边界框精度、Mask质量"""
    task_desc = TASK_DESCRIPTIONS.get(task, "")
    detections_json = json.dumps(detection_data, ensure_ascii=False, indent=2)
    prompt = _fill(
        ANNOTATION_QUALITY_PROMPT, task_desc=task_desc, detections_json=detections_json
    )
    # 统一使用 call_llm 路由到 Agnes 或 Ollama
    raw = await call_llm(prompt=prompt, image_b64=image_b64)
    try:
        return {"success": True, **(_parse_json(raw).get("annotation_quality", {}))}
    except Exception:
        return {"success": True, "details": raw}


async def analyze_risk(image_b64: str, detection_data: list[dict], task: str) -> dict:
    """风险分析与应对措施"""
    task_desc = TASK_DESCRIPTIONS.get(task, "")
    domain = RISK_DOMAIN.get(task, RISK_DOMAIN["construction"])
    detections_json = json.dumps(detection_data, ensure_ascii=False, indent=2)
    prompt = _fill(
        RISK_ANALYSIS_PROMPT,
        domain=domain["domain"],
        domain_knowledge=domain["knowledge"],
        task_desc=task_desc,
        detections_json=detections_json,
    )
    raw = await call_llm(prompt=prompt, image_b64=image_b64)
    try:
        return {"success": True, **(_parse_json(raw).get("risk_analysis", {}))}
    except Exception:
        return {"success": True, "details": raw}


async def chat_about_results(
    image_b64: str, detection_data: list[dict], question: str, task: str
) -> str:
    """交互问答（单 Agent）"""
    task_desc = TASK_DESCRIPTIONS.get(task, "")
    detections_json = json.dumps(detection_data, ensure_ascii=False, indent=2)
    prompt = _fill(
        CHAT_PROMPT,
        task_desc=task_desc,
        detections_json=detections_json,
        question=question,
    )
    return await call_llm(prompt=prompt, image_b64=image_b64)


async def chat_thinking_chain(
    image_b64: str, detection_data: list[dict], question: str, task: str
) -> dict:
    """多 Agent 思辨链：思考者 → 执行者 → 审阅者 → 最终回答"""
    task_desc = TASK_DESCRIPTIONS.get(task, "")
    detections_json = json.dumps(detection_data, ensure_ascii=False, indent=2)
    detections_summary = json.dumps(
        {
            "count": len(detection_data),
            "classes": list(set(d.get("class_name", "?") for d in detection_data)),
            "avg_confidence": round(
                sum(d.get("confidence", 0) for d in detection_data)
                / max(len(detection_data), 1),
                2,
            ),
        },
        ensure_ascii=False,
    )

    errs = []

    # Step 1: Thinker
    thinker = {"dimensions": ["直接回答"], "reasoning": "", "focus": ""}
    try:
        thinker_prompt = _fill(
            THINKER_PROMPT,
            task_desc=task_desc,
            detections_summary=detections_summary,
            question=question,
        )
        thinker_raw = await call_llm(prompt=thinker_prompt, image_b64=image_b64)
        thinker = _parse_json(thinker_raw).get("thinking", thinker)
    except Exception as e:
        errs.append(f"思考者失败: {e}")

    dims = thinker.get("dimensions", ["直接回答"])
    focus = thinker.get("focus", "")
    dims_list = "\n".join(f"- {d}" for d in dims)

    # Step 2: Executor
    executor_raw = ""
    try:
        executor_prompt = _fill(
            EXECUTOR_PROMPT,
            task_desc=task_desc,
            detections_json=detections_json,
            question=question,
            dimensions_list=dims_list,
            focus=focus,
        )
        executor_raw = await call_llm(prompt=executor_prompt, image_b64=image_b64)
    except Exception as e:
        errs.append(f"执行者失败: {e}")
        executor_raw = f"（执行者未能生成回答: {e}）"

    # Step 3: Reviewer
    reviewer = {"score": 0, "issues": [], "missing": "", "revised_answer": executor_raw}
    try:
        reviewer_prompt = _fill(
            REVIEWER_PROMPT,
            task_desc=task_desc,
            question=question,
            current_answer=executor_raw,
        )
        reviewer_raw = await call_llm(prompt=reviewer_prompt)
        reviewer = _parse_json(reviewer_raw).get("review", reviewer)
    except Exception as e:
        errs.append(f"审阅者失败: {e}")

    return {
        "thinker": {
            "dimensions": dims,
            "reasoning": thinker.get("reasoning", ""),
            "focus": focus,
        },
        "draft": executor_raw,
        "review": {
            "score": reviewer.get("score", 0),
            "issues": reviewer.get("issues", []),
            "missing": reviewer.get("missing", ""),
        },
        "final_answer": reviewer.get("revised_answer", executor_raw),
        "errors": errs if errs else None,
    }


# ==================== 统一 LLM 调用入口 ====================


def _get_backend() -> str:
    """根据配置选择 LLM 后端"""
    return LLM_BACKEND


async def call_llm(
    prompt: str,
    image_b64: str | None = None,
    system_message: str | None = None,
    temperature: float = 0.3,
) -> str:
    """
    统一 LLM 调用入口，根据配置路由到 Agnes API 或 Ollama。

    Args:
        prompt: 用户提示词
        image_b64: 可选的 base64 图片
        system_message: 可选的系统消息
        temperature: 采样温度

    Returns:
        LLM 返回的文本
    """
    backend = _get_backend()
    if backend == "agnes":
        return await _call_agnes_api(
            prompt=prompt,
            image_b64=image_b64,
            system_message=system_message,
            temperature=temperature,
        )
    else:
        return await _call_ollama(
            prompt=prompt,
            image_b64=image_b64,
            system_message=system_message,
            temperature=temperature,
        )


async def call_llm_for_agent(
    messages: list[dict],
    temperature: float = 0.3,
) -> str:
    """
    专门给 Agent 使用的 LLM 调用（文本为主，支持多轮对话）。
    始终使用 Agnes API 格式。
    """
    return await _call_agnes_api(
        prompt=messages[-1]["content"]
        if isinstance(messages[-1]["content"], str)
        else "",
        system_message=None,  # system message 已包含在 messages 中
        temperature=temperature,
    )


async def check_llm_status() -> dict:
    """检查 LLM 后端状态"""
    backend = _get_backend()
    if backend == "agnes":
        try:
            body = {
                "model": AGNES_MODEL,
                "messages": [{"role": "user", "content": "hi"}],
                "max_tokens": 5,
                "temperature": 0,
            }
            headers = {
                "Authorization": f"Bearer {AGNES_API_KEY}",
                "Content-Type": "application/json",
            }
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.post(
                    f"{AGNES_BASE_URL}/chat/completions", json=body, headers=headers
                )
            return {
                "available": True,
                "backend": "agnes",
                "model": AGNES_MODEL,
                "status": "ok"
                if resp.status_code == 200
                else f"error: {resp.status_code}",
            }
        except Exception as e:
            return {
                "available": False,
                "backend": "agnes",
                "error": str(e),
            }
    else:
        # 回退到 Ollama 检查
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.get(f"{OLLAMA_URL}/api/tags")
                data = resp.json()
                models = [m["name"] for m in data.get("models", [])]
                return {
                    "available": True,
                    "backend": "ollama",
                    "model_loaded": OLLAMA_MODEL in models,
                    "current_model": OLLAMA_MODEL,
                    "models": models,
                }
        except Exception as e:
            return {"available": False, "error": str(e)}
