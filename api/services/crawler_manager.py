# -*- coding: utf-8 -*-
# Copyright (c) 2025 relakkes@gmail.com
#
# This file is part of MediaCrawler project.
# Repository: https://github.com/NanmiCoder/MediaCrawler/blob/main/api/services/crawler_manager.py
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
import subprocess
import signal
import os
from typing import Optional, List, Dict, Any
from datetime import datetime
from pathlib import Path

from ..schemas import CrawlerStartRequest, LogEntry


class CrawlerManager:
    """Crawler process manager"""

    def __init__(self):
        self._lock = asyncio.Lock()
        self.process: Optional[subprocess.Popen] = None
        self.status = "idle"
        self.started_at: Optional[datetime] = None
        self.current_config: Optional[CrawlerStartRequest] = None
        self.last_config: Optional[CrawlerStartRequest] = None
        self._log_id = 0
        self._logs: List[LogEntry] = []
        self._read_task: Optional[asyncio.Task] = None
        # Project root directory
        self._project_root = Path(__file__).parent.parent.parent
        self._log_dir = self._project_root / "logs"
        self._log_max = int(os.getenv("CRAWLER_LOG_MAX", "1000"))
        # Log queue - for pushing to WebSocket
        self._log_queue: Optional[asyncio.Queue] = None

    @property
    def logs(self) -> List[LogEntry]:
        return self._logs

    def get_log_queue(self) -> asyncio.Queue:
        """Get or create log queue"""
        if self._log_queue is None:
            self._log_queue = asyncio.Queue()
        return self._log_queue

    def clear_logs(self) -> None:
        """Clear in-memory logs and pending queue."""
        self._logs = []
        self._log_id = 0
        if self._log_queue is None:
            self._log_queue = asyncio.Queue()
            return
        try:
            while True:
                self._log_queue.get_nowait()
        except asyncio.QueueEmpty:
            pass

    def _create_log_entry(self, message: str, level: str = "info") -> LogEntry:
        """Create log entry"""
        self._log_id += 1
        timestamp = datetime.now()
        entry = LogEntry(
            id=self._log_id,
            timestamp=timestamp.strftime("%H:%M:%S"),
            level=level,
            message=message
        )
        self._logs.append(entry)
        # Keep last N logs in memory
        if len(self._logs) > self._log_max:
            self._logs = self._logs[-self._log_max:]
        # Persist logs to file (daily)
        try:
            self._log_dir.mkdir(parents=True, exist_ok=True)
            log_file = self._log_dir / f"crawler-{timestamp.strftime('%Y%m%d')}.log"
            with log_file.open("a", encoding="utf-8") as handle:
                handle.write(
                    f"{timestamp.strftime('%Y-%m-%d %H:%M:%S')} [{level.upper()}] {message}\n"
                )
            # Keep only last N lines in log file
            try:
                if log_file.exists():
                    with log_file.open("r", encoding="utf-8") as handle:
                        lines = handle.readlines()
                    if len(lines) > self._log_max:
                        lines = lines[-self._log_max:]
                        with log_file.open("w", encoding="utf-8") as handle:
                            handle.writelines(lines)
            except Exception:
                pass
        except Exception:
            pass
        return entry

    def _resolve_log_file(self, date: Optional[str]) -> Path:
        """Resolve log file path for a given date (YYYY-MM-DD or YYYYMMDD)."""
        if date:
            try:
                date_obj = datetime.fromisoformat(date)
                date_str = date_obj.strftime("%Y%m%d")
            except Exception:
                if date.isdigit() and len(date) == 8:
                    date_str = date
                else:
                    date_str = datetime.now().strftime("%Y%m%d")
        else:
            date_str = datetime.now().strftime("%Y%m%d")
        return self._log_dir / f"crawler-{date_str}.log"

    def _parse_persisted_line(self, line: str, log_id: int) -> LogEntry:
        """Parse a persisted log line into LogEntry."""
        text = line.rstrip("\n")
        timestamp = ""
        level = "info"
        message = text
        if " [" in text and "] " in text:
            ts_part, _, rest = text.partition(" [")
            level_part, _, msg_part = rest.partition("] ")
            if ts_part:
                timestamp = ts_part
            if level_part:
                lvl = level_part.strip().lower()
                level = "warning" if lvl == "warn" else lvl
            if msg_part:
                message = msg_part
        if not timestamp:
            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        return LogEntry(id=log_id, timestamp=timestamp, level=level, message=message)

    def read_log_file(self, date: Optional[str], offset: int = 0, limit: int = 1000) -> Dict[str, Any]:
        """Read logs from persisted file with offset/limit."""
        log_file = self._resolve_log_file(date)
        if not log_file.exists():
            return {"logs": [], "total": 0, "file": log_file.name}
        logs: List[LogEntry] = []
        total = 0
        with log_file.open("r", encoding="utf-8") as handle:
            for line in handle:
                if not line.strip():
                    continue
                if total >= offset and (limit <= 0 or len(logs) < limit):
                    logs.append(self._parse_persisted_line(line, total + 1))
                total += 1
        return {"logs": logs, "total": total, "file": log_file.name}

    async def _push_log(self, entry: LogEntry):
        """Push log to queue"""
        if self._log_queue is not None:
            try:
                self._log_queue.put_nowait(entry)
            except asyncio.QueueFull:
                pass

    def _parse_log_level(self, line: str) -> str:
        """Parse log level"""
        line_upper = line.upper()
        if "ERROR" in line_upper or "FAILED" in line_upper:
            return "error"
        elif "WARNING" in line_upper or "WARN" in line_upper:
            return "warning"
        elif "SUCCESS" in line_upper or "完成" in line or "成功" in line:
            return "success"
        elif "DEBUG" in line_upper:
            return "debug"
        return "info"

    async def start(self, config: CrawlerStartRequest) -> bool:
        """Start crawler process"""
        async with self._lock:
            if self.process and self.process.poll() is None:
                return False

            # Clear old logs
            self._logs = []
            self._log_id = 0

            # Clear pending queue (don't replace object to avoid WebSocket broadcast coroutine holding old queue reference)
            if self._log_queue is None:
                self._log_queue = asyncio.Queue()
            else:
                try:
                    while True:
                        self._log_queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass

            # Build command line arguments
            cmd = self._build_command(config)

            # Log start information
            entry = self._create_log_entry(f"Starting crawler: {' '.join(cmd)}", "info")
            await self._push_log(entry)

            try:
                # Start subprocess
                self.process = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    encoding='utf-8',
                    bufsize=1,
                    cwd=str(self._project_root),
                    env={**os.environ, "PYTHONUNBUFFERED": "1"}
                )

                self.status = "running"
                self.started_at = datetime.now()
                self.current_config = config
                self.last_config = config

                entry = self._create_log_entry(
                    f"Crawler started on platform: {config.platform.value}, type: {config.crawler_type.value}",
                    "success"
                )
                await self._push_log(entry)

                # Start log reading task
                self._read_task = asyncio.create_task(self._read_output())

                return True
            except Exception as e:
                self.status = "error"
                entry = self._create_log_entry(f"Failed to start crawler: {str(e)}", "error")
                await self._push_log(entry)
                return False

    async def stop(self, keep_config: bool = False, final_status: str = "idle") -> bool:
        """Stop crawler process"""
        async with self._lock:
            if not self.process or self.process.poll() is not None:
                return False

            self.status = "stopping"
            entry = self._create_log_entry("Sending SIGTERM to crawler process...", "warning")
            await self._push_log(entry)

            try:
                self.process.send_signal(signal.SIGTERM)

                # Wait for graceful exit (up to 15 seconds)
                for _ in range(30):
                    if self.process.poll() is not None:
                        break
                    await asyncio.sleep(0.5)

                # If still not exited, force kill
                if self.process.poll() is None:
                    entry = self._create_log_entry("Process not responding, sending SIGKILL...", "warning")
                    await self._push_log(entry)
                    self.process.kill()

                entry = self._create_log_entry("Crawler process terminated", "info")
                await self._push_log(entry)

            except Exception as e:
                entry = self._create_log_entry(f"Error stopping crawler: {str(e)}", "error")
                await self._push_log(entry)

            self.status = final_status
            if not keep_config:
                self.current_config = None

            # Cancel log reading task
            if self._read_task:
                self._read_task.cancel()
                self._read_task = None

            return True

    async def pause(self) -> bool:
        """Pause crawler process (graceful stop with checkpoint kept)."""
        return await self.stop(keep_config=True, final_status="paused")

    async def resume(self) -> bool:
        """Resume crawler process from last config."""
        if self.process and self.process.poll() is None:
            return False
        if not self.last_config:
            return False
        return await self.start(self.last_config)

    def get_status(self) -> dict:
        """Get current status"""
        return {
            "status": self.status,
            "platform": self.current_config.platform.value if self.current_config else None,
            "crawler_type": self.current_config.crawler_type.value if self.current_config else None,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "error_message": None
        }

    def _build_command(self, config: CrawlerStartRequest) -> list:
        """Build main.py command line arguments"""
        cmd = ["uv", "run", "python", "main.py"]

        cmd.extend(["--platform", config.platform.value])
        cmd.extend(["--lt", config.login_type.value])
        cmd.extend(["--type", config.crawler_type.value])
        cmd.extend(["--save_data_option", config.save_option.value])

        # Pass different arguments based on crawler type
        if config.crawler_type.value == "search" and config.keywords:
            cmd.extend(["--keywords", config.keywords])
        elif config.crawler_type.value == "detail" and config.specified_ids:
            cmd.extend(["--specified_id", config.specified_ids])
        elif config.crawler_type.value == "creator" and config.creator_ids:
            cmd.extend(["--creator_id", config.creator_ids])

        if config.start_page != 1:
            cmd.extend(["--start", str(config.start_page)])
        if config.max_notes_count is not None:
            cmd.extend(["--max_notes_count", str(config.max_notes_count)])

        cmd.extend(["--get_comment", "true" if config.enable_comments else "false"])
        cmd.extend(["--get_sub_comment", "true" if config.enable_sub_comments else "false"])
        if config.max_comments_count_singlenotes is not None:
            cmd.extend(["--max_comments_count_singlenotes", str(config.max_comments_count_singlenotes)])

        # 评论过滤配置
        if config.comment_filter_mode:
            cmd.extend(["--comment_filter_mode", config.comment_filter_mode.value])
        if config.comment_filter_text:
            cmd.extend(["--comment_filter_text", config.comment_filter_text])

        if config.cookies:
            cmd.extend(["--cookies", config.cookies])

        # Dedup configuration
        if getattr(config, "dedup_mode", None):
            cmd.extend(["--dedup_mode", config.dedup_mode])
        cmd.extend(["--force_update", "true" if config.force_update else "false"])

        cmd.extend(["--headless", "true" if config.headless else "false"])

        return cmd

    async def _read_output(self):
        """Asynchronously read process output"""
        loop = asyncio.get_event_loop()

        try:
            while self.process and self.process.poll() is None:
                # Read a line in thread pool
                line = await loop.run_in_executor(
                    None, self.process.stdout.readline
                )
                if line:
                    line = line.strip()
                    if line:
                        level = self._parse_log_level(line)
                        entry = self._create_log_entry(line, level)
                        await self._push_log(entry)

            # Read remaining output
            if self.process and self.process.stdout:
                remaining = await loop.run_in_executor(
                    None, self.process.stdout.read
                )
                if remaining:
                    for line in remaining.strip().split('\n'):
                        if line.strip():
                            level = self._parse_log_level(line)
                            entry = self._create_log_entry(line.strip(), level)
                            await self._push_log(entry)

            # Process ended
            if self.status == "running":
                exit_code = self.process.returncode if self.process else -1
                if exit_code == 0:
                    entry = self._create_log_entry("Crawler completed successfully", "success")
                else:
                    entry = self._create_log_entry(f"Crawler exited with code: {exit_code}", "warning")
                await self._push_log(entry)
                self.status = "idle"

        except asyncio.CancelledError:
            pass
        except Exception as e:
            entry = self._create_log_entry(f"Error reading output: {str(e)}", "error")
            await self._push_log(entry)


# Global singleton
crawler_manager = CrawlerManager()
