# -*- coding: utf-8 -*-
"""Build Bilibili search checkpoints from existing data files.

Usage:
  python tools/build_bili_checkpoint.py
  python tools/build_bili_checkpoint.py --page-size 20 --dry-run
  python tools/build_bili_checkpoint.py --keywords "keyword1,keyword2"
"""

from __future__ import annotations

import argparse
import glob
import json
import math
import sqlite3
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Dict, Set, Iterable


def iter_search_contents(files: Iterable[str]) -> Dict[str, Set[str]]:
    kw_map: Dict[str, Set[str]] = defaultdict(set)
    for file_path in files:
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            continue
        if not isinstance(data, list):
            continue
        for item in data:
            if not isinstance(item, dict):
                continue
            keyword = item.get("source_keyword")
            if not keyword:
                continue
            video_id = item.get("video_id")
            if not video_id:
                continue
            kw_map[str(keyword)].add(str(video_id))
    return kw_map


def load_keywords_file(path: Path) -> Set[str]:
    if not path.exists():
        return set()
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        return set()
    keywords = data.get("keywords", {})
    if not isinstance(keywords, dict):
        return set()
    return {str(k) for k in keywords.keys()}


def ensure_db(conn: sqlite3.Connection) -> None:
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


def upsert_checkpoint(conn: sqlite3.Connection, keyword: str, last_page: int, status: str) -> None:
    now = datetime.utcnow().isoformat()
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


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Bilibili search checkpoints from existing data.")
    parser.add_argument("--page-size", type=int, default=20, help="Search page size (default: 20)")
    parser.add_argument("--dry-run", action="store_true", help="Only print results, do not write DB")
    parser.add_argument("--keywords", type=str, default="", help="Comma-separated keywords to limit")
    parser.add_argument(
        "--db",
        type=str,
        default=str(Path("database") / "bili_checkpoint.db"),
        help="SQLite db path",
    )
    args = parser.parse_args()

    data_files = glob.glob(str(Path("data") / "bili" / "json" / "search_contents_*.json"))
    kw_map = iter_search_contents(data_files)

    kw_file = Path("data") / ".dedup" / "bili_keywords.json"
    kw_map_keys = load_keywords_file(kw_file)
    for k in kw_map_keys:
        kw_map.setdefault(k, set())

    if args.keywords:
        allow = {k.strip() for k in args.keywords.split(",") if k.strip()}
        kw_map = {k: v for k, v in kw_map.items() if k in allow}

    if not kw_map:
        print("No keywords found to build checkpoints.")
        return

    total = 0
    if not args.dry_run:
        db_path = Path(args.db)
        db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(db_path)
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        ensure_db(conn)
    else:
        conn = None

    for keyword, vids in sorted(kw_map.items(), key=lambda x: x[0]):
        count = len(vids)
        last_page = int(math.ceil(count / float(args.page_size))) if count > 0 else 0
        status = "running" if count > 0 else "pending"
        print(f"[{keyword}] items={count} last_page={last_page} status={status}")
        if conn is not None:
            upsert_checkpoint(conn, keyword, last_page, status)
        total += 1

    if conn is not None:
        conn.commit()
        conn.close()
        print(f"Checkpoint DB updated: {args.db} (keywords={total})")
    else:
        print(f"Dry run completed (keywords={total})")


if __name__ == "__main__":
    main()
