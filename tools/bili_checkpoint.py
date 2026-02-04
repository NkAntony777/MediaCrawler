# -*- coding: utf-8 -*-
"""Bilibili checkpoint storage for resume crawling."""

from __future__ import annotations

import asyncio
import sqlite3
import threading
from datetime import datetime
from pathlib import Path
from typing import Optional, Dict, Any


def _get_db_path() -> Path:
    root = Path(__file__).resolve().parents[1]
    db_dir = root / "database"
    db_dir.mkdir(parents=True, exist_ok=True)
    return db_dir / "bili_checkpoint.db"


class BiliSearchCheckpoint:
    def __init__(self) -> None:
        self._db_path = _get_db_path()
        self._lock = threading.Lock()
        self._ensure_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, check_same_thread=False)
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        return conn

    def _ensure_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS bili_search_checkpoint (
                    keyword TEXT PRIMARY KEY,
                    last_page INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )

    def _get_state(self, keyword: str) -> Optional[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT last_page, status, updated_at FROM bili_search_checkpoint WHERE keyword = ?",
                (keyword,),
            ).fetchone()
        if not row:
            return None
        return {"last_page": int(row[0]), "status": row[1], "updated_at": row[2]}

    def _upsert(self, keyword: str, last_page: int, status: str) -> None:
        now = datetime.utcnow().isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO bili_search_checkpoint (keyword, last_page, status, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(keyword) DO UPDATE SET
                    last_page = excluded.last_page,
                    status = excluded.status,
                    updated_at = excluded.updated_at
                """,
                (keyword, int(last_page), status, now),
            )

    def _mark_completed(self, keyword: str) -> None:
        now = datetime.utcnow().isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                UPDATE bili_search_checkpoint
                SET status = ?, updated_at = ?
                WHERE keyword = ?
                """,
                ("completed", now, keyword),
            )

    def _clear(self, keyword: Optional[str] = None) -> None:
        with self._lock, self._connect() as conn:
            if keyword:
                conn.execute("DELETE FROM bili_search_checkpoint WHERE keyword = ?", (keyword,))
            else:
                conn.execute("DELETE FROM bili_search_checkpoint")

    def get_resume_page(self, keyword: str, start_page: int) -> int:
        state = self._get_state(keyword)
        if not state:
            return start_page
        last_page = state.get("last_page", 0)
        resume_page = max(int(start_page), int(last_page) + 1)
        return resume_page

    async def get_resume_page_async(self, keyword: str, start_page: int) -> int:
        return await asyncio.to_thread(self.get_resume_page, keyword, start_page)

    async def update_page_async(self, keyword: str, page: int, status: str = "running") -> None:
        await asyncio.to_thread(self._upsert, keyword, page, status)

    async def mark_completed_async(self, keyword: str) -> None:
        await asyncio.to_thread(self._mark_completed, keyword)

    async def clear_async(self, keyword: Optional[str] = None) -> None:
        await asyncio.to_thread(self._clear, keyword)


_checkpoint_instance: Optional[BiliSearchCheckpoint] = None


def get_bili_search_checkpoint() -> BiliSearchCheckpoint:
    global _checkpoint_instance
    if _checkpoint_instance is None:
        _checkpoint_instance = BiliSearchCheckpoint()
    return _checkpoint_instance
