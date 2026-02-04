# -*- coding: utf-8 -*-
"""
配置管理API
提供当前配置获取和更新接口
"""

from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

import config as app_config

router = APIRouter(prefix="/config", tags=["config"])


class ConfigResponse(BaseModel):
    """当前配置响应"""
    platform: str
    save_data_option: str
    enable_comments: bool
    enable_sub_comments: bool
    max_notes_count: int
    max_comments_count_singlenotes: int
    comment_filter_mode: str
    comment_filter_text: str
    headless: bool
    login_type: str
    crawler_type: str


class ConfigUpdateRequest(BaseModel):
    """配置更新请求"""
    save_data_option: Optional[str] = None
    enable_comments: Optional[bool] = None
    enable_sub_comments: Optional[bool] = None
    comment_filter_mode: Optional[str] = None
    comment_filter_text: Optional[str] = None
    headless: Optional[bool] = None


@router.get("/current", response_model=ConfigResponse)
async def get_current_config():
    """获取当前配置"""
    return ConfigResponse(
        platform=getattr(app_config, 'PLATFORM', 'bili'),
        save_data_option=getattr(app_config, 'SAVE_DATA_OPTION', 'json'),
        enable_comments=getattr(app_config, 'ENABLE_GET_COMMENTS', True),
        enable_sub_comments=getattr(app_config, 'ENABLE_GET_SUB_COMMENTS', False),
        max_notes_count=getattr(app_config, 'CRAWLER_MAX_NOTES_COUNT', 0),
        max_comments_count_singlenotes=getattr(app_config, 'CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES', 0),
        comment_filter_mode=getattr(app_config, 'COMMENT_FILTER_MODE', 'all'),
        comment_filter_text=getattr(app_config, 'COMMENT_FILTER_TEXT', ''),
        headless=getattr(app_config, 'HEADLESS', False),
        login_type=getattr(app_config, 'LOGIN_TYPE', 'qrcode'),
        crawler_type=getattr(app_config, 'CRAWLER_TYPE', 'search'),
    )


@router.post("/update")
async def update_config(request: ConfigUpdateRequest):
    """更新配置（仅更新内存中的配置，不影响已运行的爬虫）"""
    if request.save_data_option is not None:
        app_config.SAVE_DATA_OPTION = request.save_data_option
    if request.enable_comments is not None:
        app_config.ENABLE_GET_COMMENTS = request.enable_comments
    if request.enable_sub_comments is not None:
        app_config.ENABLE_GET_SUB_COMMENTS = request.enable_sub_comments
    if request.comment_filter_mode is not None:
        app_config.COMMENT_FILTER_MODE = request.comment_filter_mode
    if request.comment_filter_text is not None:
        app_config.COMMENT_FILTER_TEXT = request.comment_filter_text
    if request.headless is not None:
        app_config.HEADLESS = request.headless
        app_config.CDP_HEADLESS = request.headless
    
    return {"status": "ok", "message": "配置已更新"}


@router.get("/platforms")
async def get_platforms():
    """获取支持的平台列表"""
    return {
        "platforms": [
            {"id": "bili", "name": "Bilibili", "icon": "📺"},
            {"id": "xhs", "name": "小红书", "icon": "📕"},
            {"id": "dy", "name": "抖音", "icon": "🎵"},
            {"id": "ks", "name": "快手", "icon": "🎬"},
            {"id": "wb", "name": "微博", "icon": "🌐"},
            {"id": "tieba", "name": "贴吧", "icon": "💬"},
            {"id": "zhihu", "name": "知乎", "icon": "❓"},
        ]
    }


@router.get("/save-options")
async def get_save_options():
    """获取数据保存选项"""
    return {
        "options": [
            {"value": "json", "label": "JSON 文件", "description": "保存为JSON格式文件"},
            {"value": "csv", "label": "CSV 文件", "description": "保存为CSV格式文件"},
            {"value": "excel", "label": "Excel 文件", "description": "保存为Excel格式文件"},
            {"value": "sqlite", "label": "SQLite 数据库", "description": "保存到SQLite数据库"},
            {"value": "db", "label": "MySQL 数据库", "description": "保存到MySQL数据库"},
            {"value": "postgres", "label": "PostgreSQL 数据库", "description": "保存到PostgreSQL数据库"},
            {"value": "mongodb", "label": "MongoDB 数据库", "description": "保存到MongoDB数据库"},
        ]
    }


@router.get("/filter-modes")
async def get_filter_modes():
    """获取评论过滤模式"""
    return {
        "modes": [
            {"value": "all", "label": "爬取所有评论", "description": "不过滤，保存所有评论数据"},
            {"value": "image_only", "label": "仅爬取带图片的评论", "description": "只保存包含图片的评论"},
            {"value": "text_match", "label": "仅爬取包含特定文字的评论", "description": "只保存包含指定关键词的评论"},
        ]
    }
