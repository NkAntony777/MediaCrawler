# -*- coding: utf-8 -*-
# Copyright (c) 2025 relakkes@gmail.com
#
# This file is part of MediaCrawler project.
# Repository: https://github.com/NanmiCoder/MediaCrawler/blob/main/api/routers/crawler.py
# GitHub: https://github.com/NanmiCoder
# Licensed under NON-COMMERCIAL LEARNING LICENSE 1.1
#
# 声明：本代码仅供学习和研究目的使用。使用者应遵守以下原则：
# 1. 不得用于任何商业用途。
# 2. 使用时应遵守目标平台的使用条款和robots.txt规则。
# 3. 不得进行大规模爬取或对平台造成运营干扰。
# 4. 应合理控制请求频率，避免给目标平台带来不必要的负担。
# 5. 不得用于任何非法或不当的用途。
#
# 详细许可条款请参阅项目根目录下的LICENSE文件。
# 使用本代码即表示您同意遵守上述原则和LICENSE中的所有条款。

from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from ..schemas import CrawlerStartRequest, CrawlerStatusResponse
from ..services import crawler_manager
from tools.duplicate_manager import DuplicateManager
from tools.comment_cursor import get_comment_cursor_manager

router = APIRouter(prefix="/crawler", tags=["crawler"])


@router.post("/start")
async def start_crawler(request: CrawlerStartRequest):
    """Start crawler task"""
    success = await crawler_manager.start(request)
    if not success:
        # Handle concurrent/duplicate requests: if process is already running, return 400 instead of 500
        if crawler_manager.process and crawler_manager.process.poll() is None:
            raise HTTPException(status_code=400, detail="Crawler is already running")
        raise HTTPException(status_code=500, detail="Failed to start crawler")

    return {"status": "ok", "message": "Crawler started successfully"}


@router.post("/stop")
async def stop_crawler():
    """Stop crawler task"""
    success = await crawler_manager.stop()
    if not success:
        # Handle concurrent/duplicate requests: if process already exited/doesn't exist, return 400 instead of 500
        if not crawler_manager.process or crawler_manager.process.poll() is not None:
            raise HTTPException(status_code=400, detail="No crawler is running")
        raise HTTPException(status_code=500, detail="Failed to stop crawler")

    return {"status": "ok", "message": "Crawler stopped successfully"}


@router.post("/pause")
async def pause_crawler():
    """Pause crawler task"""
    success = await crawler_manager.pause()
    if not success:
        if not crawler_manager.process or crawler_manager.process.poll() is not None:
            raise HTTPException(status_code=400, detail="No crawler is running")
        raise HTTPException(status_code=500, detail="Failed to pause crawler")
    return {"status": "ok", "message": "Crawler paused successfully"}


@router.post("/resume")
async def resume_crawler():
    """Resume crawler task"""
    success = await crawler_manager.resume()
    if not success:
        raise HTTPException(status_code=400, detail="No crawler to resume")
    return {"status": "ok", "message": "Crawler resumed successfully"}


@router.get("/status", response_model=CrawlerStatusResponse)
async def get_crawler_status():
    """Get crawler status"""
    return crawler_manager.get_status()


@router.get("/logs")
async def get_logs(limit: int = 500):
    """Get recent logs"""
    logs = crawler_manager.logs[-limit:] if limit > 0 else crawler_manager.logs
    return {"logs": [log.model_dump() for log in logs]}


@router.get("/logs/history")
async def get_log_history(
    date: Optional[str] = Query(None, description="Log date in YYYY-MM-DD"),
    offset: int = Query(0, ge=0),
    limit: int = Query(1000, ge=0),
):
    """Get persisted logs from file with offset/limit."""
    result = crawler_manager.read_log_file(date, offset=offset, limit=limit)
    return {
        "logs": [log.model_dump() for log in result["logs"]],
        "total": result["total"],
        "file": result["file"],
    }


@router.post("/logs/clear")
async def clear_logs():
    """Clear in-memory logs"""
    crawler_manager.clear_logs()
    return {"status": "ok"}


@router.get("/check-duplicate")
async def check_duplicate(
    platform: str = Query(..., description="Platform name"),
    keyword: str = Query(..., description="Search keyword"),
    dedup_mode: str = Query("strict", description="Deduplication mode"),
    force_update: bool = Query(False, description="Force update, ignore dedup")
):
    """Check if keyword has been crawled recently"""
    try:
        manager = DuplicateManager(platform, dedup_mode)
        
        # 检查关键词历史
        history = await manager.get_keyword_history(keyword)
        should_skip = await manager.should_skip_keyword(keyword, force_update=force_update)
        
        # 获取去重统计
        stats = await manager.get_stats()
        
        return {
            "keyword": keyword,
            "platform": platform,
            "should_skip": should_skip,
            "history": history,
            "dedup_stats": stats,
            "message": "该关键词已在24小时内爬取过，建议跳过" if should_skip else "可以开始爬取"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/clear-dedup-cache")
async def clear_dedup_cache(
    platform: str = Query(..., description="Platform name"),
    item_type: Optional[str] = Query(None, description="Item type (contents/comments/creators), empty for all")
):
    """Clear deduplication cache"""
    try:
        manager = DuplicateManager(platform, "strict")
        await manager.clear_dedup_cache(item_type)

        if item_type in (None, "comments"):
            cursor = get_comment_cursor_manager(platform)
            try:
                if cursor.cursor_file.exists():
                    cursor.cursor_file.unlink()
            except Exception:
                pass
        
        return {
            "status": "ok",
            "message": f"Cleared dedup cache for {platform}" + (f"/{item_type}" if item_type else "/all")
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
