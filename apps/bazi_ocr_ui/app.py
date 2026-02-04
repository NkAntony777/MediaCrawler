from __future__ import annotations

import asyncio
import base64
import io
import json
import os
import re
import shutil
import uuid
import csv
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from starlette.responses import StreamingResponse


ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data" / "bili" / "json"
ENRICHED_DIR = ROOT_DIR / "data_enriched" / "bili" / "json"
TEMPLATES_DIR = Path(__file__).resolve().parent / "templates"
STATIC_DIR = Path(__file__).resolve().parent / "static"

def _load_env_file(path: Path) -> None:
    if not path.exists():
        return
    try:
        content = path.read_text(encoding="utf-8")
    except OSError:
        return
    for line in content.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file(ROOT_DIR / ".env")
_load_env_file(Path(__file__).resolve().parent / ".env")

API_BASE = os.getenv("SILICONFLOW_API_BASE", "https://api.siliconflow.cn/v1")
API_KEY = os.getenv("SILICONFLOW_API_KEY", "").strip()

PRIMARY_MODEL = "Qwen/Qwen3-VL-32B-Instruct"
FALLBACK_MODEL = "zai-org/GLM-4.6V"

JOBS_FILE = ROOT_DIR / "data_enriched" / "bili" / "ocr_jobs.json"
JOBS: Dict[str, Dict[str, Any]] = {}
JOB_TASKS: Dict[str, asyncio.Task] = {}
JOB_LOCK = asyncio.Lock()

GAN = set("甲乙丙丁戊己庚辛壬癸")
ZHI = set("子丑寅卯辰巳午未申酉戌亥")

app = FastAPI(title="Bazi OCR UI", version="0.1.0")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(TEMPLATES_DIR / "index.html")


@app.get("/job")
def job_page() -> FileResponse:
    return FileResponse(TEMPLATES_DIR / "job.html")


@app.get("/api/files")
def list_files() -> JSONResponse:
    if not DATA_DIR.exists():
        raise HTTPException(status_code=404, detail="data directory not found")
    files = sorted([p.name for p in DATA_DIR.glob("*.json")])
    return JSONResponse({"files": files})


@app.get("/api/files/summary")
def list_files_summary() -> JSONResponse:
    if not DATA_DIR.exists():
        raise HTTPException(status_code=404, detail="data directory not found")
    results: List[Dict[str, Any]] = []
    for path in sorted(DATA_DIR.glob("*.json")):
        enriched = _resolve_enriched_file(path)
        source = enriched if enriched.exists() else path
        try:
            data = _load_json(source)
        except Exception:
            data = []
        with_images = 0
        ocr_done = 0
        if isinstance(data, list):
            for rec in data:
                image_url = _extract_image_url(rec.get("pictures"))
                if not image_url:
                    continue
                with_images += 1
                if _has_bazi_ocr(rec):
                    ocr_done += 1
        ocr_missing = max(with_images - ocr_done, 0)
        results.append(
            {
                "file": path.name,
                "source": "enriched" if enriched.exists() else "data",
                "with_images": with_images,
                "ocr_done": ocr_done,
                "ocr_missing": ocr_missing,
                "data_mtime": datetime.utcfromtimestamp(path.stat().st_mtime).isoformat(timespec="seconds") + "Z",
                "data_size": path.stat().st_size,
                "enriched_exists": enriched.exists(),
                "enriched_mtime": datetime.utcfromtimestamp(enriched.stat().st_mtime).isoformat(timespec="seconds") + "Z"
                if enriched.exists()
                else None,
                "enriched_size": enriched.stat().st_size if enriched.exists() else None,
            }
        )
    return JSONResponse({"files": results})


@app.post("/api/files/reset_ocr")
def reset_ocr(payload: Dict[str, Any]) -> JSONResponse:
    file_name = payload.get("file")
    if not file_name:
        raise HTTPException(status_code=400, detail="file required")
    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    if not enriched.exists():
        enriched.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, enriched)
    if payload.get("backup", True):
        trash = ENRICHED_DIR / ".trash"
        trash.mkdir(parents=True, exist_ok=True)
        stamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        shutil.copy2(enriched, trash / f"{file_name}.{stamp}.bak.json")
    data = _load_json(enriched)
    if isinstance(data, list):
        for rec in data:
            rec.pop("bazi_ocr", None)
    _write_json(enriched, data)
    return JSONResponse({"ok": True})


@app.post("/api/files/delete_enriched")
def delete_enriched(payload: Dict[str, Any]) -> JSONResponse:
    file_name = payload.get("file")
    if not file_name:
        raise HTTPException(status_code=400, detail="file required")
    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    if not enriched.exists():
        raise HTTPException(status_code=404, detail="enriched file not found")
    if payload.get("permanent"):
        enriched.unlink(missing_ok=True)
        return JSONResponse({"ok": True, "deleted": True})
    trash = ENRICHED_DIR / ".trash"
    trash.mkdir(parents=True, exist_ok=True)
    stamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    dest = trash / f"{file_name}.{stamp}.json"
    shutil.move(str(enriched), dest)
    return JSONResponse({"ok": True, "deleted": True, "trashed": dest.name})


def _read_text_with_fallback(path: Path) -> str:
    for enc in ("utf-8", "utf-8-sig"):
        try:
            return path.read_text(encoding=enc)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="replace")


def _load_json(path: Path) -> Any:
    text = _read_text_with_fallback(path)
    return json.loads(text)


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _load_jobs() -> None:
    if not JOBS_FILE.exists():
        return
    try:
        data = _load_json(JOBS_FILE)
    except Exception:
        return
    if isinstance(data, dict):
        JOBS.update(data)


def _persist_jobs() -> None:
    JOBS_FILE.parent.mkdir(parents=True, exist_ok=True)
    JOBS_FILE.write_text(json.dumps(JOBS, ensure_ascii=False, indent=2), encoding="utf-8")


_load_jobs()


def _resolve_data_file(file_name: str) -> Path:
    candidate = (DATA_DIR / file_name).resolve()
    if DATA_DIR not in candidate.parents and candidate != DATA_DIR:
        raise HTTPException(status_code=400, detail="invalid file")
    if not candidate.exists():
        raise HTTPException(status_code=404, detail="file not found")
    return candidate


def _resolve_enriched_file(source: Path) -> Path:
    rel = source.relative_to(DATA_DIR)
    return ENRICHED_DIR / rel


def _extract_image_url(pictures: Any) -> Optional[str]:
    if isinstance(pictures, list):
        return pictures[0] if pictures else None
    if isinstance(pictures, str):
        value = pictures.split(",")[0].strip()
        return value or None
    return None


def _apply_bazi_ocr(
    record: Dict[str, Any],
    fields: Dict[str, Any],
    ocr_text: str,
    model: str,
    raw_response: str,
) -> None:
    record["bazi_ocr"] = {
        "year_pillar": fields.get("year_pillar"),
        "month_pillar": fields.get("month_pillar"),
        "day_pillar": fields.get("day_pillar"),
        "hour_pillar": fields.get("hour_pillar"),
        "gender": fields.get("gender"),
        "ocr_text": ocr_text,
        "model": model,
        "raw_response": raw_response,
        "updated_at": datetime.utcnow().isoformat(timespec="seconds") + "Z",
    }


def _has_bazi_ocr(record: Dict[str, Any]) -> bool:
    bazi = record.get("bazi_ocr")
    if not isinstance(bazi, dict):
        return False
    keys = (
        "year_pillar",
        "month_pillar",
        "day_pillar",
        "hour_pillar",
        "gender",
        "ocr_text",
    )
    return any((bazi.get(key) or "").strip() for key in keys)


def _load_records(file_name: str) -> List[Dict[str, Any]]:
    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    path = enriched if enriched.exists() else source
    data = _load_json(path)
    if not isinstance(data, list):
        raise HTTPException(status_code=400, detail="json file is not an array")
    return data


def _normalize_pillar(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    value = re.sub(r"[^\u4e00-\u9fff]", "", value)
    if len(value) < 2:
        return None
    cand = value[:2]
    if cand[0] in GAN and cand[1] in ZHI:
        return cand
    return None


def _normalize_gender(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    value = value.strip()
    if "男" in value:
        return "男"
    if "女" in value:
        return "女"
    if "未知" in value:
        return "未知"
    return None


def _extract_pairs_in_order(text: str) -> List[str]:
    chars = [c for c in text if c in GAN or c in ZHI]
    pairs: List[str] = []
    current_gan: Optional[str] = None
    for ch in chars:
        if ch in GAN:
            # If two gan appear in a row, keep the latest as correction.
            current_gan = ch
            continue
        # ch is ZHI
        if not current_gan:
            # zhi without gan, skip
            continue
        pairs.append(current_gan + ch)
        current_gan = None
    return pairs


def _parse_bazi_from_text(text: str) -> Dict[str, Optional[str]]:
    if not text:
        text = ""
    # Normalize common OCR spacing issues between gan/zhi characters.
    text = text.replace("：", ":")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[\u3000]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(
        r"([甲乙丙丁戊己庚辛壬癸])\s+([子丑寅卯辰巳午未申酉戌亥])",
        r"\1\2",
        text,
    )
    patterns = {
        "year_pillar": r"年\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])",
        "month_pillar": r"月\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])",
        "day_pillar": r"日\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])",
        "hour_pillar": r"时\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])",
    }
    result: Dict[str, Optional[str]] = {
        "year_pillar": None,
        "month_pillar": None,
        "day_pillar": None,
        "hour_pillar": None,
        "gender": None,
    }
    for key, pattern in patterns.items():
        match = re.search(pattern, text)
        if match:
            result[key] = _normalize_pillar(match.group(1) + match.group(2))
    for key, pattern in {
        "year_pillar": r"年\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])",
        "month_pillar": r"月\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])",
        "day_pillar": r"日\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])",
        "hour_pillar": r"时\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])",
    }.items():
        if result.get(key):
            continue
        match = re.search(pattern, text)
        if match:
            result[key] = _normalize_pillar(match.group(1))
    gender_match = re.search(r"性别[:：]?\s*(男|女|未知)", text)
    if gender_match:
        result["gender"] = _normalize_gender(gender_match.group(1))
    if not result["gender"]:
        if re.search(r"男命|乾造", text):
            result["gender"] = "男"
        elif re.search(r"女命|坤造", text):
            result["gender"] = "女"
    if not result["gender"]:
        if re.search(r"元男", text):
            result["gender"] = "男"
        elif re.search(r"元女", text):
            result["gender"] = "女"
    if not result["gender"]:
        loose_gender = re.search(r"(?:^|[\s:：])?(男|女|未知)(?=\s|$)", text)
        if loose_gender:
            result["gender"] = _normalize_gender(loose_gender.group(1))

    # Fallback: take gan-zhi pairs in order to fill missing fields.
    pairs = _extract_pairs_in_order(text)
    if pairs:
        if not result["year_pillar"] and len(pairs) >= 1:
            result["year_pillar"] = pairs[0]
        if not result["month_pillar"] and len(pairs) >= 2:
            result["month_pillar"] = pairs[1]
        if not result["day_pillar"] and len(pairs) >= 3:
            result["day_pillar"] = pairs[2]
        if not result["hour_pillar"] and len(pairs) >= 4:
            result["hour_pillar"] = pairs[3]
    return result


def _extract_json_from_text(text: str) -> Optional[Dict[str, Any]]:
    match = re.search(r"\{.*\}", text, re.S)
    if not match:
        return None
    block = match.group(0)
    try:
        return json.loads(block)
    except json.JSONDecodeError:
        return None


def _merge_bazi_fields(
    parsed: Dict[str, Any], fallback_text: str, ocr_text: Optional[str] = None
) -> Dict[str, Any]:
    fields = {
        "year_pillar": _normalize_pillar(parsed.get("year_pillar")) if parsed else None,
        "month_pillar": _normalize_pillar(parsed.get("month_pillar")) if parsed else None,
        "day_pillar": _normalize_pillar(parsed.get("day_pillar")) if parsed else None,
        "hour_pillar": _normalize_pillar(parsed.get("hour_pillar")) if parsed else None,
        "gender": _normalize_gender(parsed.get("gender")) if parsed else None,
    }
    fallback_fields = _parse_bazi_from_text(ocr_text or "")
    fallback_text_fields = _parse_bazi_from_text(fallback_text)
    for key in fields:
        if not fields[key]:
            fields[key] = fallback_fields.get(key)
        if not fields[key]:
            fields[key] = fallback_text_fields.get(key)
    return fields


def _score_fields(fields: Dict[str, Any]) -> int:
    return sum(
        1
        for key in ("year_pillar", "month_pillar", "day_pillar", "hour_pillar")
        if fields.get(key)
    )


def _image_to_data_url(image: Image.Image, max_size: int = 1400) -> str:
    image = image.convert("RGB")
    if max(image.size) > max_size:
        image.thumbnail((max_size, max_size))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=88, optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{encoded}"


def _generate_top_crop(image: Image.Image) -> Dict[str, Any]:
    width, height = image.size
    y2 = int(height * 0.55)
    if y2 <= 0:
        y2 = height
    crop = image.crop((0, 0, width, y2))
    return {"label": "top55", "image": crop}


async def _download_image(url: str) -> Optional[Image.Image]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Referer": "https://www.bilibili.com",
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=headers)
    if resp.status_code != 200:
        return None
    try:
        return Image.open(io.BytesIO(resp.content))
    except Exception:
        return None


async def _fetch_image_bytes(url: str) -> Optional[bytes]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Referer": "https://www.bilibili.com",
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=headers)
    if resp.status_code != 200:
        return None
    return resp.content


async def _call_siliconflow_ocr(image_url: str, model: str) -> Dict[str, Any]:
    if not API_KEY:
        raise HTTPException(status_code=400, detail="SILICONFLOW_API_KEY not set")
    prompt = (
        "你是一个OCR+信息抽取器，只输出一行文本，不要任何解释或多余内容。"
        "格式为：性别(男/女/未知)+空格+四柱依次拼接，例如：男 癸未辛酉丁未己酉。"
        "四柱必须是天干地支两字组合，不要插入空格。"
        "性别判断规则优先级：元男/元女 > 乾造/坤造 > 男命/女命。"
        "其中元男/乾造/男命=男，元女/坤造/女命=女。"
        "性别通常显示在“日干”上方或附近，请优先观察该区域的文字。"
        "如果性别无法确定，使用“未知”。不要输出诸如<begin_of_box>之类的标记。"
    )
    payload = {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": image_url}},
                ],
            }
        ],
        "temperature": 0,
        "max_tokens": 800,
    }
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            f"{API_BASE.rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {API_KEY}"},
            json=payload,
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    data = resp.json()
    content = (
        data.get("choices", [{}])[0]
        .get("message", {})
        .get("content", "")
        .strip()
    )
    parsed = _extract_json_from_text(content)
    ocr_text = None
    if isinstance(parsed, dict):
        ocr_text = parsed.get("ocr_text")
    if not ocr_text:
        ocr_text = content
    fields = _merge_bazi_fields(parsed or {}, content, ocr_text)
    return {
        "fields": fields,
        "ocr_text": ocr_text,
        "raw_response": content,
    }


async def _run_ocr_with_crops(
    image_url: str,
    model_primary: str,
    model_fallback: Optional[str] = None,
) -> Dict[str, Any]:
    image = await _download_image(image_url)
    if image:
        crop = _generate_top_crop(image)
        candidate = {
            "label": crop["label"],
            "url": _image_to_data_url(crop["image"]),
            "source": "crop",
        }
    else:
        candidate = {"label": "full", "url": image_url, "source": "original"}

    attempts: List[Dict[str, Any]] = []
    result = await _call_siliconflow_ocr(candidate["url"], model_primary)
    score = _score_fields(result["fields"])
    attempts.append(
        {
            "model": model_primary,
            "label": candidate["label"],
            "score": score,
            "source": candidate["source"],
        }
    )

    response = {
        **result,
        "score": score,
        "model_used": model_primary,
        "crop_used": candidate["label"],
        "source": candidate["source"],
        "fallback_used": False,
        "attempts": attempts,
    }

    if model_primary == PRIMARY_MODEL and model_fallback and score < 4:
        fallback = await _call_siliconflow_ocr(candidate["url"], model_fallback)
        fallback_score = _score_fields(fallback["fields"])
        attempts.append(
            {
                "model": model_fallback,
                "label": candidate["label"],
                "score": fallback_score,
                "source": candidate["source"],
            }
        )
        if fallback_score >= score:
            response = {
                **fallback,
                "score": fallback_score,
                "model_used": model_fallback,
                "crop_used": candidate["label"],
                "source": candidate["source"],
                "fallback_used": True,
                "attempts": attempts,
            }
        else:
            response["attempts"] = attempts

    return response


@app.get("/api/records")
def list_records(
    file: str = Query(...),
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=200),
    only_with_images: bool = Query(True),
) -> JSONResponse:
    records = _load_records(file)
    total = len(records)

    def _has_image(rec: Dict[str, Any]) -> bool:
        value = rec.get("pictures")
        if isinstance(value, list):
            return len(value) > 0
        if isinstance(value, str):
            return value.strip() != ""
        return False

    if only_with_images:
        records = [r for r in records if _has_image(r)]

    sliced = records[offset : offset + limit]
    return JSONResponse(
        {
            "total": total,
            "filtered": len(records),
            "offset": offset,
            "limit": limit,
            "records": sliced,
        }
    )


@app.post("/api/ocr")
async def ocr_image(payload: Dict[str, Any]) -> JSONResponse:
    image_url = payload.get("image_url")
    model = payload.get("model")
    fallback_model = payload.get("fallback_model") or FALLBACK_MODEL
    if not image_url or not model:
        raise HTTPException(status_code=400, detail="image_url and model required")
    result = await _run_ocr_with_crops(image_url, model, fallback_model)
    return JSONResponse(result)


@app.get("/api/image")
async def proxy_image(url: str = Query(...)) -> StreamingResponse:
    data = await _fetch_image_bytes(url)
    if not data:
        raise HTTPException(status_code=404, detail="image fetch failed")
    return StreamingResponse(io.BytesIO(data), media_type="image/jpeg")


@app.get("/api/ocr/health")
async def ocr_health() -> JSONResponse:
    if not API_KEY:
        return JSONResponse({"status": "error", "error": "SILICONFLOW_API_KEY not set"})
    start = datetime.utcnow()
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                f"{API_BASE.rstrip('/')}/models",
                headers={"Authorization": f"Bearer {API_KEY}"},
            )
        latency_ms = int((datetime.utcnow() - start).total_seconds() * 1000)
        if resp.status_code != 200:
            return JSONResponse(
                {"status": "error", "error": resp.text, "latency_ms": latency_ms}
            )
        return JSONResponse({"status": "ok", "latency_ms": latency_ms})
    except Exception as exc:
        latency_ms = int((datetime.utcnow() - start).total_seconds() * 1000)
        return JSONResponse({"status": "error", "error": str(exc), "latency_ms": latency_ms})


def _calc_progress(job: Dict[str, Any]) -> None:
    counts = job["counts"]
    total = counts.get("total", 0) or 0
    done = counts.get("done", 0) + counts.get("failed", 0) + counts.get("skipped", 0)
    percent = int(done * 100 / total) if total else 0
    job["progress"]["percent"] = percent
    if job.get("started_at"):
        started = datetime.fromisoformat(job["started_at"])
        elapsed = max((datetime.utcnow() - started).total_seconds(), 1)
        rate = done / elapsed * 60
        job["progress"]["rate"] = round(rate, 2)
        remaining = max(total - done, 0)
        job["progress"]["eta_sec"] = int(remaining / (rate / 60)) if rate > 0 else None


async def _run_batch_job(job_id: str) -> None:
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            return
        job["status"] = "running"
        job["started_at"] = datetime.utcnow().isoformat(timespec="seconds")
        _calc_progress(job)
        _persist_jobs()

    file_name = job["file"]
    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    if not enriched.exists():
        enriched.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, enriched)

    data = _load_json(enriched)
    index = {str(rec.get("comment_id")): i for i, rec in enumerate(data)}
    file_lock = asyncio.Lock()

    items = []
    total_images = 0
    done_existing = 0
    skipped = 0
    failed_only_ids = job["options"].get("failed_only_ids") or []
    for rec in data:
        image_url = _extract_image_url(rec.get("pictures"))
        if not image_url:
            continue
        total_images += 1
        has_ocr = _has_bazi_ocr(rec)
        if has_ocr:
            done_existing += 1
        if failed_only_ids:
            if str(rec.get("comment_id")) not in failed_only_ids:
                continue
            if has_ocr:
                skipped += 1
                continue
        if job["options"].get("only_missing") and has_ocr:
            continue
        items.append((str(rec.get("comment_id")), image_url))

    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            return
        if failed_only_ids:
            job["counts"]["total"] = len(failed_only_ids)
            job["counts"]["done"] = 0
            job["counts"]["failed"] = 0
            job["counts"]["skipped"] = skipped
        elif job["options"].get("only_missing"):
            job["counts"]["total"] = total_images
            job["counts"]["done"] = done_existing
            job["counts"]["failed"] = 0
            job["counts"]["skipped"] = 0
        else:
            job["counts"]["total"] = len(items)
            job["counts"]["done"] = 0
            job["counts"]["failed"] = 0
            job["counts"]["skipped"] = 0
        _calc_progress(job)
        _persist_jobs()

    queue: asyncio.Queue = asyncio.Queue()
    for item in items:
        queue.put_nowait(item)

    concurrency = max(1, int(job["options"].get("concurrency") or 1))
    max_items = int(job["options"].get("max_items") or 0)
    processed = 0
    retries = int(job["options"].get("retries") or 0)
    model_primary = job["options"].get("model_primary") or PRIMARY_MODEL
    model_fallback = job["options"].get("model_fallback") or FALLBACK_MODEL
    rpm_limit = int(job["options"].get("rpm_limit") or 0)
    rate_lock = asyncio.Lock()
    request_times: List[float] = []

    async def rate_limit() -> None:
        if rpm_limit <= 0:
            return
        while True:
            async with rate_lock:
                now = time.time()
                request_times[:] = [t for t in request_times if now - t < 60]
                if len(request_times) < rpm_limit:
                    request_times.append(now)
                    return
                wait_for = 60 - (now - request_times[0])
            await asyncio.sleep(max(wait_for, 0.1))

    async def worker() -> None:
        nonlocal processed
        while True:
            if queue.empty():
                return
            if max_items and processed >= max_items:
                return
            async with JOB_LOCK:
                job_state = JOBS.get(job_id)
                if not job_state:
                    return
                if job_state.get("status") == "cancelled":
                    return
                if job_state.get("paused"):
                    await asyncio.sleep(0.5)
                    continue
            comment_id, image_url = await queue.get()
            if max_items and processed >= max_items:
                queue.task_done()
                return
            processed += 1
            success = False
            last_error = ""
            for attempt in range(retries + 1):
                try:
                    await rate_limit()
                    result = await _run_ocr_with_crops(
                        image_url, model_primary, model_fallback
                    )
                    fields = result["fields"]
                    async with file_lock:
                        _apply_bazi_ocr(
                            data[index[comment_id]],
                            fields,
                            result.get("ocr_text", ""),
                            result.get("model_used", model_primary),
                            result.get("raw_response", ""),
                        )
                        _write_json(enriched, data)
                    success = True
                    break
                except Exception as exc:
                    last_error = str(exc)
                    if attempt < retries:
                        await asyncio.sleep(min(2 ** attempt, 8))
            async with JOB_LOCK:
                job_state = JOBS.get(job_id)
                if not job_state:
                    queue.task_done()
                    return
                if success:
                    job_state["counts"]["done"] += 1
                else:
                    job_state["counts"]["failed"] += 1
                    job_state["errors"].append(
                        {"comment_id": comment_id, "error": last_error}
                    )
                    job_state["errors"] = job_state["errors"][-10:]
                _calc_progress(job_state)
                job_state["last_heartbeat"] = datetime.utcnow().isoformat(timespec="seconds")
                _persist_jobs()
            queue.task_done()

    workers = [asyncio.create_task(worker()) for _ in range(concurrency)]
    await queue.join()
    for task in workers:
        task.cancel()

    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            return
        if job.get("status") not in ("cancelled", "failed"):
            job["status"] = "completed"
        job["ended_at"] = datetime.utcnow().isoformat(timespec="seconds")
        _calc_progress(job)
        _persist_jobs()


@app.post("/api/batch/start")
async def batch_start(payload: Dict[str, Any]) -> JSONResponse:
    file_name = payload.get("file")
    if not file_name:
        raise HTTPException(status_code=400, detail="file required")
    job_id = str(uuid.uuid4())
    job = {
        "job_id": job_id,
        "file": file_name,
        "status": "queued",
        "created_at": datetime.utcnow().isoformat(timespec="seconds"),
        "started_at": None,
        "ended_at": None,
        "last_heartbeat": None,
        "paused": False,
        "counts": {"total": 0, "done": 0, "failed": 0, "skipped": 0},
        "progress": {"percent": 0, "rate": 0, "eta_sec": None},
        "options": {
            "only_missing": bool(payload.get("only_missing", True)),
            "concurrency": int(payload.get("concurrency") or 6),
            "max_items": int(payload.get("max_items") or 0),
            "retries": int(payload.get("retries") or 2),
            "model_primary": payload.get("model_primary") or PRIMARY_MODEL,
            "model_fallback": payload.get("model_fallback") or FALLBACK_MODEL,
            "rpm_limit": int(payload.get("rpm_limit") or 1200),
            "failed_only_ids": payload.get("failed_only_ids") or [],
        },
        "errors": [],
    }
    async with JOB_LOCK:
        JOBS[job_id] = job
        _persist_jobs()
    task = asyncio.create_task(_run_batch_job(job_id))
    JOB_TASKS[job_id] = task
    return JSONResponse({"job_id": job_id})


@app.post("/api/batch/pause")
async def batch_pause(payload: Dict[str, Any]) -> JSONResponse:
    job_id = payload.get("job_id")
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")
        job["paused"] = True
        job["status"] = "paused"
        _persist_jobs()
    return JSONResponse({"ok": True})


@app.post("/api/batch/resume")
async def batch_resume(payload: Dict[str, Any]) -> JSONResponse:
    job_id = payload.get("job_id")
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")
        job["paused"] = False
        if job["status"] == "paused":
            job["status"] = "running"
        _persist_jobs()
    if job_id not in JOB_TASKS or JOB_TASKS[job_id].done():
        JOB_TASKS[job_id] = asyncio.create_task(_run_batch_job(job_id))
    return JSONResponse({"ok": True})


@app.post("/api/batch/stop")
async def batch_stop(payload: Dict[str, Any]) -> JSONResponse:
    job_id = payload.get("job_id")
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")
        job["status"] = "cancelled"
        job["ended_at"] = datetime.utcnow().isoformat(timespec="seconds")
        _persist_jobs()
    return JSONResponse({"ok": True})


@app.get("/api/batch/status")
async def batch_status(job_id: str = Query(...)) -> JSONResponse:
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")
        return JSONResponse(job)


@app.get("/api/batch/list")
async def batch_list() -> JSONResponse:
    async with JOB_LOCK:
        jobs = sorted(JOBS.values(), key=lambda j: j.get("created_at") or "", reverse=True)
        return JSONResponse({"jobs": jobs[:20]})


@app.post("/api/batch/retry_failed")
async def batch_retry_failed(payload: Dict[str, Any]) -> JSONResponse:
    job_id = payload.get("job_id")
    if not job_id:
        raise HTTPException(status_code=400, detail="job_id required")
    async with JOB_LOCK:
        base_job = JOBS.get(job_id)
        if not base_job:
            raise HTTPException(status_code=404, detail="job not found")
    failed_ids = [str(item.get("comment_id")) for item in base_job.get("errors", []) if item.get("comment_id")]
    if not failed_ids:
        raise HTTPException(status_code=400, detail="no failed items")
    new_job_payload = {
        "file": base_job["file"],
        "only_missing": True,
        "concurrency": payload.get("concurrency") or base_job["options"].get("concurrency"),
        "rpm_limit": payload.get("rpm_limit") or base_job["options"].get("rpm_limit"),
        "max_items": payload.get("max_items") or 0,
        "retries": payload.get("retries") or 2,
        "model_primary": payload.get("model_primary") or base_job["options"].get("model_primary"),
        "model_fallback": payload.get("model_fallback") or base_job["options"].get("model_fallback"),
        "failed_only_ids": failed_ids,
    }
    return await batch_start(new_job_payload)


@app.get("/api/batch/failed_export")
async def batch_failed_export(
    job_id: str = Query(...),
    format: str = Query("json"),
) -> StreamingResponse:
    async with JOB_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")
    file_name = job["file"]
    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    path = enriched if enriched.exists() else source
    data = _load_json(path)
    index = {str(rec.get("comment_id")): rec for rec in data}
    failed = []
    for item in job.get("errors", []):
        comment_id = str(item.get("comment_id"))
        rec = index.get(comment_id)
        failed.append(
            {
                "comment_id": comment_id,
                "image_url": _extract_image_url(rec.get("pictures")) if rec else None,
                "error": item.get("error"),
            }
        )
    if format.lower() == "csv":
        buffer = io.StringIO()
        writer = csv.DictWriter(buffer, fieldnames=["comment_id", "image_url", "error"])
        writer.writeheader()
        writer.writerows(failed)
        csv_bytes = buffer.getvalue().encode("utf-8")
        return StreamingResponse(
            io.BytesIO(csv_bytes),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=failed_{job_id}.csv"},
        )
    json_bytes = json.dumps(failed, ensure_ascii=False, indent=2).encode("utf-8")
    return StreamingResponse(
        io.BytesIO(json_bytes),
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename=failed_{job_id}.json"},
    )


@app.post("/api/save")
def save_record(payload: Dict[str, Any]) -> JSONResponse:
    file_name = payload.get("file")
    comment_id = payload.get("comment_id")
    fields = payload.get("fields")
    ocr_text = payload.get("ocr_text", "")
    model = payload.get("model", "")
    raw_response = payload.get("raw_response", "")

    if not file_name or not comment_id or not isinstance(fields, dict):
        raise HTTPException(status_code=400, detail="file, comment_id, fields required")

    source = _resolve_data_file(file_name)
    enriched = _resolve_enriched_file(source)
    if not enriched.exists():
        enriched.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, enriched)

    data = _load_json(enriched)
    updated = False
    for rec in data:
        if str(rec.get("comment_id")) == str(comment_id):
            _apply_bazi_ocr(rec, fields, ocr_text, model, raw_response)
            updated = True
            break
    if not updated:
        raise HTTPException(status_code=404, detail="comment_id not found")
    _write_json(enriched, data)
    return JSONResponse({"ok": True, "output_file": str(enriched.relative_to(ROOT_DIR))})
