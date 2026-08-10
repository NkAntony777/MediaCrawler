@echo off
chcp 65001 >nul
title MediaCrawler - 服务启动器

echo ==========================================
echo    MediaCrawler Pro - 服务启动器
echo ==========================================
echo.
echo   Web UI + API + 八字OCR 统一由后端服务提供
echo   (前端构建产物由后端托管, 单端口访问)
echo.

REM 检查Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到 Python，请先安装
    pause
    exit /b 1
)
echo [✓] Python 已安装

echo.
echo [1/2] 正在启动后端服务...
echo    服务将运行在 http://localhost:8080
echo    (Web UI / API / 八字OCR 均在此端口)
echo.

REM 在新窗口启动后端API
start "MediaCrawler API (端口8080)" cmd /k "cd /d %~dp0 && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload"

echo [2/2] 打开浏览器...
timeout /t 3 /nobreak >nul
start "" "http://localhost:8080"

echo.
echo 如需重新构建前端(修改 apps/webui_new 源码后):
echo   cd apps\webui_new && npm run build
echo.
pause
