# -*- coding: utf-8 -*-
# Copyright (c) 2025 relakkes@gmail.com
#
# This file is part of MediaCrawler project.
# Repository: https://github.com/NanmiCoder/MediaCrawler/blob/main/tools/async_file_writer.py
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

import asyncio
import csv
import json
import os
import pathlib
from datetime import datetime
import time
from typing import Dict, List, Set
import aiofiles
import config
from tools.utils import utils
from tools.words import AsyncWordCloudGenerator
from tools.duplicate_manager import get_duplicate_manager
from tools.comment_cursor import get_comment_cursor_manager

class AsyncFileWriter:
    _file_locks: Dict[str, asyncio.Lock] = {}
    _file_locks_guard = asyncio.Lock()
    _rebuild_targets: Set[str] = set()
    _rebuild_targets_guard = asyncio.Lock()

    def __init__(self, platform: str, crawler_type: str):
        self.platform = platform
        self.crawler_type = crawler_type
        self.wordcloud_generator = AsyncWordCloudGenerator() if config.ENABLE_GET_WORDCLOUD else None

    def _get_file_path(self, file_type: str, item_type: str) -> str:
        base_path = f"data/{self.platform}/{file_type}"
        pathlib.Path(base_path).mkdir(parents=True, exist_ok=True)
        file_name = f"{self.crawler_type}_{item_type}_{utils.get_current_date()}.{file_type}"
        return f"{base_path}/{file_name}"

    @classmethod
    async def _get_file_lock(cls, file_path: str) -> asyncio.Lock:
        async with cls._file_locks_guard:
            lock = cls._file_locks.get(file_path)
            if lock is None:
                lock = asyncio.Lock()
                cls._file_locks[file_path] = lock
            return lock

    async def _acquire_os_lock(self, file_path: str) -> str:
        lock_path = f"{file_path}.lock"
        timeout_sec = float(getattr(config, "FILE_LOCK_TIMEOUT_SEC", 30.0))
        stale_sec = float(getattr(config, "FILE_LOCK_STALE_SEC", 120.0))
        start = time.monotonic()
        while True:
            try:
                fd = os.open(lock_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    f.write(f"{os.getpid()} {time.time()}\n")
                return lock_path
            except FileExistsError:
                lock_pid = None
                lock_pid_valid = False
                try:
                    with open(lock_path, "r", encoding="utf-8") as f:
                        parts = f.read().strip().split()
                        if parts:
                            lock_pid = int(parts[0])
                            lock_pid_valid = True
                except Exception:
                    lock_pid = None
                try:
                    mtime = os.path.getmtime(lock_path)
                except FileNotFoundError:
                    await asyncio.sleep(0.05)
                    continue
                pid_alive = not lock_pid_valid
                if lock_pid_valid:
                    try:
                        os.kill(lock_pid, 0)
                        pid_alive = True
                    except PermissionError:
                        pid_alive = True
                    except OSError:
                        pid_alive = False
                if (lock_pid_valid and not pid_alive) or (time.time() - mtime > stale_sec):
                    try:
                        os.remove(lock_path)
                        continue
                    except Exception:
                        pass
                if time.monotonic() - start > timeout_sec:
                    utils.logger.warning(
                        f"[AsyncFileWriter] Waiting for file lock too long: {lock_path}"
                    )
                    start = time.monotonic()
                await asyncio.sleep(0.1)

    async def _release_os_lock(self, lock_path: str) -> None:
        try:
            os.remove(lock_path)
        except FileNotFoundError:
            pass

    async def _replace_file_with_retry(self, src_path: str, dst_path: str) -> None:
        retry_times = int(getattr(config, "FILE_REPLACE_RETRY_TIMES", 8))
        retry_delay = float(getattr(config, "FILE_REPLACE_RETRY_DELAY_SEC", 0.05))

        last_error = None
        for attempt in range(1, retry_times + 2):
            try:
                os.replace(src_path, dst_path)
                return
            except PermissionError as exc:
                last_error = exc
                if attempt >= retry_times + 1:
                    break
                await asyncio.sleep(retry_delay * attempt)

        if last_error is not None:
            raise last_error

        os.replace(src_path, dst_path)

    async def write_to_csv(self, item: Dict, item_type: str):
        file_path = self._get_file_path('csv', item_type)
        file_lock = await self._get_file_lock(file_path)
        async with file_lock:
            os_lock_path = await self._acquire_os_lock(file_path)
            file_exists = os.path.exists(file_path)
            try:
                async with aiofiles.open(file_path, 'a', newline='', encoding='utf-8-sig') as f:
                    writer = csv.DictWriter(f, fieldnames=item.keys())
                    if not file_exists or await f.tell() == 0:
                        await writer.writeheader()
                    await writer.writerow(item)
            finally:
                await self._release_os_lock(os_lock_path)

    async def write_single_item_to_json(self, item: Dict, item_type: str, check_duplicate: bool = True):
        """
        写入单个项目到JSON文件
        
        Args:
            item: 要写入的数据项
            item_type: 数据类型 (contents, comments, creators等)
            check_duplicate: 是否检查重复，默认True
        """
        file_path = self._get_file_path('json', item_type)
        rebuild_target = False
        try:
            if os.path.exists(file_path) and os.path.getsize(file_path) == 0:
                async with self._rebuild_targets_guard:
                    if file_path not in self._rebuild_targets:
                        self._rebuild_targets.add(file_path)
                        utils.logger.warning(
                            "[AsyncFileWriter] Detected existing empty JSON file, "
                            f"start rebuild mode without dedup: {file_path}"
                        )
                    rebuild_target = True
            else:
                async with self._rebuild_targets_guard:
                    rebuild_target = file_path in self._rebuild_targets
        except OSError:
            async with self._rebuild_targets_guard:
                rebuild_target = file_path in self._rebuild_targets

        # 去重检查
        if (
            check_duplicate
            and hasattr(config, 'DEDUP_MODE')
            and config.DEDUP_MODE != "none"
            and not getattr(config, 'FORCE_UPDATE', False)
            and not rebuild_target
        ):
            # Comment cursor incremental filter
            if item_type == "comments":
                cursor_manager = get_comment_cursor_manager(self.platform)
                skip_detail = await cursor_manager.should_skip_detail(item)
                if skip_detail:
                    comment_id = item.get("comment_id") or item.get("id")
                    utils.logger.info(
                        "[AsyncFileWriter] Skip write (cursor): "
                        f"content_id={skip_detail.get('content_id')}, "
                        f"comment_id={comment_id}, "
                        f"ts={skip_detail.get('ts')}, last_ts={skip_detail.get('last_ts')}"
                    )
                    return False
            dedup_manager = get_duplicate_manager(self.platform, config.DEDUP_MODE)
            if await dedup_manager.is_duplicate(item, item_type):
                item_id = dedup_manager.get_item_id(item, item_type) or (
                    item.get("video_id")
                    or item.get("comment_id")
                    or item.get("note_id")
                    or item.get("aweme_id")
                    or item.get("dynamic_id")
                    or item.get("user_id")
                )
                utils.logger.info(
                    "[AsyncFileWriter] Skip write (duplicate): "
                    f"item_type={item_type}, id={item_id}, mode={config.DEDUP_MODE}"
                )
                return False
        
        file_lock = await self._get_file_lock(file_path)
        async with file_lock:
            os_lock_path = await self._acquire_os_lock(file_path)
            existing_data = []
            try:
                if os.path.exists(file_path) and os.path.getsize(file_path) > 0:
                    async with aiofiles.open(file_path, 'r', encoding='utf-8') as f:
                        try:
                            content = await f.read()
                            if content:
                                existing_data = json.loads(content)
                            if not isinstance(existing_data, list):
                                existing_data = [existing_data]
                        except json.JSONDecodeError:
                            # Preserve the unreadable snapshot for manual recovery/debugging.
                            backup_name = f"{file_path}.corrupt.{datetime.now().strftime('%Y%m%d_%H%M%S')}"
                            try:
                                os.replace(file_path, backup_name)
                            except Exception:
                                pass
                            existing_data = []

                existing_data.append(item)
                tmp_path = f"{file_path}.tmp.{os.getpid()}.{time.time_ns()}"
                payload = json.dumps(existing_data, ensure_ascii=False, indent=4)
                try:
                    async with aiofiles.open(tmp_path, 'w', encoding='utf-8') as f:
                        await f.write(payload)
                    await self._replace_file_with_retry(tmp_path, file_path)
                except Exception:
                    try:
                        if os.path.exists(tmp_path):
                            os.remove(tmp_path)
                    except Exception:
                        pass
                    raise
            finally:
                await self._release_os_lock(os_lock_path)
            
            # 记录已保存的ID到去重管理器
            if (
                check_duplicate
                and hasattr(config, 'DEDUP_MODE')
                and config.DEDUP_MODE != "none"
            ):
                dedup_manager = get_duplicate_manager(self.platform, config.DEDUP_MODE)
                await dedup_manager.mark_as_saved(item, item_type)
                if item_type == "comments":
                    cursor_manager = get_comment_cursor_manager(self.platform)
                    await cursor_manager.update_cursor(item)
            
            return True

    async def generate_wordcloud_from_comments(self):
        """
        Generate wordcloud from comments data
        Only works when ENABLE_GET_WORDCLOUD and ENABLE_GET_COMMENTS are True
        """
        if not config.ENABLE_GET_WORDCLOUD or not config.ENABLE_GET_COMMENTS:
            return

        if not self.wordcloud_generator:
            return

        try:
            # Read comments from JSON file
            comments_file_path = self._get_file_path('json', 'comments')
            if not os.path.exists(comments_file_path) or os.path.getsize(comments_file_path) == 0:
                utils.logger.info(f"[AsyncFileWriter.generate_wordcloud_from_comments] No comments file found at {comments_file_path}")
                return

            async with aiofiles.open(comments_file_path, 'r', encoding='utf-8') as f:
                content = await f.read()
                if not content:
                    utils.logger.info(f"[AsyncFileWriter.generate_wordcloud_from_comments] Comments file is empty")
                    return

                comments_data = json.loads(content)
                if not isinstance(comments_data, list):
                    comments_data = [comments_data]

            # Filter comments data to only include 'content' field
            # Handle different comment data structures across platforms
            filtered_data = []
            for comment in comments_data:
                if isinstance(comment, dict):
                    # Try different possible content field names
                    content_text = comment.get('content') or comment.get('comment_text') or comment.get('text') or ''
                    if content_text:
                        filtered_data.append({'content': content_text})

            if not filtered_data:
                utils.logger.info(f"[AsyncFileWriter.generate_wordcloud_from_comments] No valid comment content found")
                return

            # Generate wordcloud
            words_base_path = f"data/{self.platform}/words"
            pathlib.Path(words_base_path).mkdir(parents=True, exist_ok=True)
            words_file_prefix = f"{words_base_path}/{self.crawler_type}_comments_{utils.get_current_date()}"

            utils.logger.info(f"[AsyncFileWriter.generate_wordcloud_from_comments] Generating wordcloud from {len(filtered_data)} comments")
            await self.wordcloud_generator.generate_word_frequency_and_cloud(filtered_data, words_file_prefix)
            utils.logger.info(f"[AsyncFileWriter.generate_wordcloud_from_comments] Wordcloud generated successfully at {words_file_prefix}")

        except Exception as e:
            utils.logger.error(f"[AsyncFileWriter.generate_wordcloud_from_comments] Error generating wordcloud: {e}")
