@echo off
chcp 65001 >nul
title MediaCrawler - 启动前后端服务

echo ==========================================
echo    MediaCrawler Pro - 服务启动器
echo ==========================================
echo.

REM 检查Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到 Node.js，请先安装
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)
echo [✓] Node.js 已安装

REM 检查Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到 Python，请先安装
    pause
    exit /b 1
)
echo [✓] Python 已安装

echo.
echo [1/3] 正在启动后端API服务...
echo    API将运行在 http://localhost:8080
echo.

REM 在新窗口启动后端API
start "MediaCrawler API (端口8080)" cmd /k "cd /d %~dp0 && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload"

echo [2/3] 等待API启动...
timeout /t 3 /nobreak >nul

echo.
echo [3/3] 正在启动Web UI...
echo    Web UI将运行在 http://localhost:3000
echo.

REM 进入新 Web UI 目录（优先 apps\webui_new，兼容旧路径）
set "WEBUI_DIR=%~dp0apps\webui_new"
if not exist "%WEBUI_DIR%\package.json" (
    set "WEBUI_DIR=%~dp0webui_new"
)
cd /d "%WEBUI_DIR%"

REM 检查是否需要安装依赖
if not exist "node_modules" (
    echo [首次运行] 正在安装依赖，请稍候...
    call npm install
    if errorlevel 1 (
        echo [错误] 依赖安装失败
        pause
        exit /b 1
    )
)

REM 启动Web UI
echo.
echo ==========================================
echo  正在启动 Web UI...
echo  启动成功后请访问: http://localhost:3000
echo ==========================================
echo.

npm run dev

pause
