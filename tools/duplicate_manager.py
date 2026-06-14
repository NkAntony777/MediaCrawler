# -*- coding: utf-8 -*-
"""
重复内容管理器 - 防止重复爬取相同内容

功能：
1. 基于内容ID去重（video_id, comment_id, note_id等）
2. 基于关键词爬取历史记录
3. 支持增量爬取（按发布时间过滤）
4. 提供多种去重模式
"""

import json
import os
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Set, Any
import aiofiles
import asyncio
import config


class DuplicateManager:
    """
    重复内容管理器
    
    支持的去重模式：
    - none: 不去重，全部爬取
    - strict: 严格去重，已存在的内容完全跳过
    - incremental: 增量模式，只爬取新发布的内容
    """
    
    def __init__(self, platform: str, dedup_mode: str = "strict"):
        self.platform = platform
        self.dedup_mode = dedup_mode  # none, strict, incremental
        
        # 数据目录
        self.data_dir = Path("data") / platform / "json"
        self.dedup_dir = Path("data") / ".dedup"  # 去重记录目录
        self.dedup_dir.mkdir(parents=True, exist_ok=True)
        
        # 内存缓存已存在的ID
        self._existing_ids: Dict[str, Set[str]] = {}
        self._loaded = False
        self._recorded_keywords: Set[str] = set()
        
    def _get_id_field(self, item_type: str) -> str:
        """获取不同内容类型的ID字段名"""
        id_fields = {
            "contents": f"{self.platform}_id",  # video_id, note_id等
            "comments": "comment_id",
            "creators": "user_id",
            "dynamics": "dynamic_id",
            "contacts": "contact_id",
        }
        # 平台特定的ID字段映射
        platform_specific = {
            "bili": {
                "contents": "video_id",
                "comments": "comment_id",
                "creators": "user_id",
            },
            "xhs": {
                "contents": "note_id",
                "comments": "comment_id",
                "creators": "user_id",
            },
            "dy": {
                "contents": "aweme_id",
                "comments": "comment_id",
                "creators": "user_id",
            },
        }
        
        if self.platform in platform_specific:
            return platform_specific[self.platform].get(item_type, "id")
        
        return id_fields.get(item_type, "id")
    
    def _get_dedup_file(self, item_type: str) -> Path:
        """获取去重记录文件路径"""
        return self.dedup_dir / f"{self.platform}_{item_type}_ids.json"
    
    def _get_keyword_file(self) -> Path:
        """获取关键词爬取历史记录文件"""
        return self.dedup_dir / f"{self.platform}_keywords.json"
    
    async def load_existing_ids(self, item_type: str) -> Set[str]:
        """加载已存在的内容ID"""
        if item_type in self._existing_ids:
            return self._existing_ids[item_type]
        
        existing_ids = set()
        
        # 1. 从去重记录文件加载
        dedup_file = self._get_dedup_file(item_type)
        if dedup_file.exists():
            try:
                async with aiofiles.open(dedup_file, 'r', encoding='utf-8') as f:
                    content = await f.read()
                    if content:
                        data = json.loads(content)
                        existing_ids.update(data.get("ids", []))
            except Exception:
                pass
        
        # 2. 从现有数据文件加载（兼容已有数据）
        if self.data_dir.exists():
            id_field = self._get_id_field(item_type)
            for json_file in self.data_dir.glob(f"*_{item_type}_*.json"):
                try:
                    async with aiofiles.open(json_file, 'r', encoding='utf-8') as f:
                        content = await f.read()
                        if content:
                            data = json.loads(content)
                            if isinstance(data, list):
                                for item in data:
                                    if id_field in item:
                                        existing_ids.add(str(item[id_field]))
                except Exception:
                    continue
        
        self._existing_ids[item_type] = existing_ids
        return existing_ids
    
    async def is_duplicate(self, item: Dict, item_type: str) -> bool:
        """检查内容是否重复"""
        if self.dedup_mode == "none":
            return False

        id_field = self._get_id_field(item_type)
        item_id = str(item.get(id_field, ""))

        if not item_id:
            return False

        existing_ids = await self.load_existing_ids(item_type)
        return item_id in existing_ids

    def get_item_id(self, item: Dict, item_type: str) -> Optional[str]:
        """Get normalized item id for logging."""
        id_field = self._get_id_field(item_type)
        value = item.get(id_field)
        if value is None or value == "":
            return None
        return str(value)
    
    async def mark_as_saved(self, item: Dict, item_type: str):
        """标记内容已保存"""
        id_field = self._get_id_field(item_type)
        item_id = str(item.get(id_field, ""))
        
        if not item_id:
            return
        
        # 更新内存缓存
        if item_type not in self._existing_ids:
            self._existing_ids[item_type] = set()
        self._existing_ids[item_type].add(item_id)
        
        # 异步写入去重记录文件
        dedup_file = self._get_dedup_file(item_type)
        await self._append_id_to_dedup_file(item_id, dedup_file)

        # 记录关键词搜索历史（仅对内容类型）
        if item_type == "contents":
            keyword = str(item.get("source_keyword") or item.get("keyword") or "").strip()
            if keyword and keyword not in self._recorded_keywords:
                await self.record_keyword_search(keyword, total_count=0)
                self._recorded_keywords.add(keyword)

        # 记录关键词搜索历史（仅对内容类型）
        if item_type == "contents":
            keyword = str(item.get("source_keyword") or item.get("keyword") or "").strip()
            if keyword and keyword not in self._recorded_keywords:
                await self.record_keyword_search(keyword, total_count=0)
                self._recorded_keywords.add(keyword)

    def _extract_item_time(self, item: Dict) -> Optional[float]:
        """Extract publish timestamp in seconds."""
        for key in ("create_time", "created_at", "publish_time", "timestamp", "ctime", "time"):
            value = item.get(key)
            if isinstance(value, (int, float)):
                ts = float(value)
                if ts > 1e12:
                    ts = ts / 1000.0
                return ts
            if isinstance(value, str):
                try:
                    return datetime.fromisoformat(value).timestamp()
                except Exception:
                    continue
        return None
    
    async def _append_id_to_dedup_file(self, item_id: str, dedup_file: Path):
        """追加ID到去重记录文件"""
        lock_file = dedup_file.with_suffix('.lock')
        timeout_sec = float(getattr(config, "FILE_LOCK_TIMEOUT_SEC", 30.0))
        stale_sec = float(getattr(config, "FILE_LOCK_STALE_SEC", 120.0))
        start = time.monotonic()
        
        # 简单的文件锁
        while lock_file.exists():
            try:
                mtime = lock_file.stat().st_mtime
                if time.time() - mtime > stale_sec:
                    lock_file.unlink(missing_ok=True)
                    break
            except FileNotFoundError:
                break
            if time.monotonic() - start > timeout_sec:
                # Warn and continue waiting to avoid corrupting dedup file
                start = time.monotonic()
            await asyncio.sleep(0.1)
        
        try:
            # 创建锁文件
            lock_file.touch()
            
            # 读取现有数据
            data = {"ids": [], "last_update": datetime.now().isoformat()}
            if dedup_file.exists():
                try:
                    async with aiofiles.open(dedup_file, 'r', encoding='utf-8') as f:
                        content = await f.read()
                        if content:
                            data = json.loads(content)
                except Exception:
                    pass
            
            # 添加新ID
            if item_id not in data["ids"]:
                data["ids"].append(item_id)
                data["last_update"] = datetime.now().isoformat()
                
                # 写入文件
                async with aiofiles.open(dedup_file, 'w', encoding='utf-8') as f:
                    await f.write(json.dumps(data, ensure_ascii=False))
        finally:
            # 删除锁文件
            if lock_file.exists():
                lock_file.unlink()
    
    async def record_keyword_search(self, keyword: str, total_count: int = 0):
        """记录关键词搜索历史"""
        keyword_file = self._get_keyword_file()
        
        # 读取现有记录
        data = {"keywords": {}}
        if keyword_file.exists():
            try:
                async with aiofiles.open(keyword_file, 'r', encoding='utf-8') as f:
                    content = await f.read()
                    if content:
                        data = json.loads(content)
            except Exception:
                pass
        
        # 更新记录
        data["keywords"][keyword] = {
            "last_search": datetime.now().isoformat(),
            "total_count": total_count,
            "search_count": data["keywords"].get(keyword, {}).get("search_count", 0) + 1
        }
        
        # 写入文件
        async with aiofiles.open(keyword_file, 'w', encoding='utf-8') as f:
            await f.write(json.dumps(data, ensure_ascii=False, indent=2))
    
    async def get_keyword_history(self, keyword: str) -> Optional[Dict]:
        """获取关键词搜索历史"""
        keyword_file = self._get_keyword_file()
        
        if not keyword_file.exists():
            return None
        
        try:
            async with aiofiles.open(keyword_file, 'r', encoding='utf-8') as f:
                content = await f.read()
                if content:
                    data = json.loads(content)
                    return data.get("keywords", {}).get(keyword)
        except Exception:
            pass
        
        return None
    
    async def should_skip_keyword(self, keyword: str, force_update: bool = False) -> bool:
        """判断是否应该跳过该关键词的搜索"""
        if self.dedup_mode == "none":
            return False
        
        if force_update:
            return False
        
        history = await self.get_keyword_history(keyword)
        if not history:
            return False
        
        # 检查上次搜索时间（支持配置小时数）
        last_search = datetime.fromisoformat(history["last_search"])
        hours_since_last = (datetime.now() - last_search).total_seconds() / 3600

        try:
            import config as _config
            hours_limit = getattr(_config, "KEYWORD_DEDUP_HOURS", 24)
        except Exception:
            hours_limit = 24

        if hours_limit <= 0:
            return False

        if hours_since_last < hours_limit:
            return True
        
        return False
    
    async def get_stats(self) -> Dict[str, Any]:
        """获取去重统计信息"""
        stats = {
            "platform": self.platform,
            "dedup_mode": self.dedup_mode,
            "item_types": {}
        }
        
        for item_type in ["contents", "comments", "creators", "dynamics", "contacts"]:
            existing_ids = await self.load_existing_ids(item_type)
            stats["item_types"][item_type] = len(existing_ids)
        
        # 关键词统计
        keyword_file = self._get_keyword_file()
        if keyword_file.exists():
            try:
                async with aiofiles.open(keyword_file, 'r', encoding='utf-8') as f:
                    content = await f.read()
                    if content:
                        data = json.loads(content)
                        stats["keywords_count"] = len(data.get("keywords", {}))
            except Exception:
                stats["keywords_count"] = 0
        
        return stats
    
    async def clear_dedup_cache(self, item_type: Optional[str] = None):
        """清除去重缓存"""
        if item_type:
            # 清除特定类型
            dedup_file = self._get_dedup_file(item_type)
            if dedup_file.exists():
                dedup_file.unlink()
            if item_type in self._existing_ids:
                del self._existing_ids[item_type]
        else:
            # 清除所有
            for f in self.dedup_dir.glob(f"{self.platform}_*_ids.json"):
                f.unlink()
            self._existing_ids.clear()


# 全局去重管理器实例缓存
_dedup_managers: Dict[str, DuplicateManager] = {}


def get_duplicate_manager(platform: str, dedup_mode: str = "strict") -> DuplicateManager:
    """获取去重管理器实例（单例模式）"""
    cache_key = f"{platform}_{dedup_mode}"
    if cache_key not in _dedup_managers:
        _dedup_managers[cache_key] = DuplicateManager(platform, dedup_mode)
    return _dedup_managers[cache_key]


def clear_all_managers():
    """清除所有去重管理器缓存"""
    _dedup_managers.clear()
