# -*- coding: utf-8 -*-
"""
Comment cursor manager - incremental comment crawling by content_id.
Stores last_comment_ts per content id in data/.dedup.
"""

import json
from datetime import datetime
from pathlib import Path
from typing import Dict, Optional, Any
import asyncio
import aiofiles


class CommentCursorManager:
    def __init__(self, platform: str):
        self.platform = platform
        self.cursor_file = Path("data") / ".dedup" / f"{platform}_comment_cursor.json"
        self.cursor_file.parent.mkdir(parents=True, exist_ok=True)
        self._cache: Dict[str, float] = {}
        self._baseline_cache: Dict[str, float] = {}
        self._initial_content_ids: Optional[set] = None
        self._loaded = False
        self._lock = asyncio.Lock()

    async def _load(self) -> None:
        if self._loaded:
            return
        if self.cursor_file.exists():
            try:
                async with aiofiles.open(self.cursor_file, "r", encoding="utf-8") as f:
                    content = await f.read()
                    if content:
                        data = json.loads(content)
                        items = data.get("items", {})
                        self._cache = {k: float(v) for k, v in items.items()}
            except Exception:
                self._cache = {}
        # Snapshot content ids at session start (used to decide first-run behavior)
        if self._initial_content_ids is None:
            self._initial_content_ids = set(self._cache.keys())
            self._baseline_cache = dict(self._cache)
        self._loaded = True

    def _extract_content_id(self, item: Dict[str, Any]) -> Optional[str]:
        for key in (
            "video_id",
            "note_id",
            "aweme_id",
            "dynamic_id",
            "post_id",
            "object_id",
            "content_id",
            "id",
        ):
            value = item.get(key)
            if value:
                return str(value)
        return None

    def _extract_comment_time(self, item: Dict[str, Any]) -> Optional[float]:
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

    async def get_cursor(self, content_id: str) -> Optional[float]:
        await self._load()
        return self._cache.get(content_id)

    async def get_baseline(self, content_id: str) -> Optional[float]:
        """Get baseline cursor captured at session start."""
        await self._load()
        return self._baseline_cache.get(content_id)

    async def should_skip(self, item: Dict[str, Any]) -> bool:
        detail = await self.should_skip_detail(item)
        return detail is not None

    async def should_skip_detail(self, item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Return skip detail when cursor filter applies."""
        content_id = self._extract_content_id(item)
        if not content_id:
            return None
        await self._load()
        if self._initial_content_ids is not None and content_id not in self._initial_content_ids:
            # First time seeing this content id in this run: do not skip
            return None
        ts = self._extract_comment_time(item)
        if ts is None:
            return None
        baseline_ts = self._baseline_cache.get(content_id)
        if baseline_ts is None:
            return None
        if ts <= baseline_ts:
            return {
                "reason": "cursor",
                "content_id": content_id,
                "ts": ts,
                "last_ts": baseline_ts,
            }
        return None

    async def update_cursor(self, item: Dict[str, Any]) -> None:
        content_id = self._extract_content_id(item)
        if not content_id:
            return
        ts = self._extract_comment_time(item)
        if ts is None:
            return

        async with self._lock:
            await self._load()
            current = self._cache.get(content_id, 0.0)
            if ts <= current:
                return
            self._cache[content_id] = ts
            data = {"items": self._cache, "last_update": datetime.now().isoformat()}
            async with aiofiles.open(self.cursor_file, "w", encoding="utf-8") as f:
                await f.write(json.dumps(data, ensure_ascii=False, indent=2))


_cursor_managers: Dict[str, CommentCursorManager] = {}


def get_comment_cursor_manager(platform: str) -> CommentCursorManager:
    if platform not in _cursor_managers:
        _cursor_managers[platform] = CommentCursorManager(platform)
    return _cursor_managers[platform]
