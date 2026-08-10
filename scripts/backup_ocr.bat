@echo off
REM OCR结果定时备份脚本 (Windows版)
REM 用法: scripts\backup_ocr.bat

setlocal

set SCRIPT_DIR=%~dp0
set PROJECT_DIR=%SCRIPT_DIR%..
set BACKUP_DIR=%PROJECT_DIR%\..\OCR-result
set SOURCE_DIR=%PROJECT_DIR%\data_enriched\bili\json

echo [%date% %time%] 开始OCR备份...

REM 确保备份目录存在
if not exist "%BACKUP_DIR%" (
    echo 克隆备份仓库...
    git clone https://github.com/NkAntony777/OCR-result.git "%BACKUP_DIR%"
)

REM 复制最新文件
if not exist "%BACKUP_DIR%\bili\json" mkdir "%BACKUP_DIR%\bili\json"
xcopy "%SOURCE_DIR%\search_comments_*.json" "%BACKUP_DIR%\bili\json\" /Y /Q

REM 检查并提交
cd /d "%BACKUP_DIR%"
git add .
git diff --cached --quiet
if %errorlevel% neq 0 (
    git commit -m "自动备份 %date% %time%"
    git push origin main
    echo [%date% %time%] 备份完成并已推送
) else (
    echo [%date% %time%] 无新变更，跳过提交
)

endlocal
