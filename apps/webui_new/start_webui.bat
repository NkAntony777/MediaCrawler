@echo off
chcp 65001 >nul
title MediaCrawler Web UI

echo ==========================================
echo    MediaCrawler Pro - Web UI 启动器
echo ==========================================
echo.

REM 检查Node.js是否安装
node --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

echo [1/4] 检测到 Node.js 版本:
node --version
echo.

REM 检查是否已安装依赖
if not exist "node_modules" (
    echo [2/4] 首次运行，正在安装依赖...
    echo 这可能需要几分钟时间，请耐心等待...
    call npm install
    if errorlevel 1 (
        echo [错误] 依赖安装失败
        pause
        exit /b 1
    )
    echo [✓] 依赖安装完成
) else (
    echo [2/4] 依赖已安装，跳过安装步骤
)
echo.

echo [3/4] 正在启动开发服务器...
echo.
echo ==========================================
echo  启动成功后，请用浏览器访问:
echo  http://localhost:3000
echo.
echo  按 Ctrl+C 停止服务器
echo ==========================================
echo.

REM 启动开发服务器
call npm run dev

if errorlevel 1 (
    echo.
    echo [错误] 服务器启动失败
    pause
    exit /b 1
)

pause
