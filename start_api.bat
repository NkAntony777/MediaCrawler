@echo off
chcp 65001 >nul
title MediaCrawler API Server
echo.
echo ==========================================
echo    MediaCrawler API Server
echo ==========================================
echo.
echo 正在启动后端API服务...
echo 服务将运行在 http://localhost:8080
echo.
echo 按 Ctrl+C 停止服务
echo.

cd /d %~dp0
uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload

pause
