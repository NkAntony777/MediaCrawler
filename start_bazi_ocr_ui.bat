@echo off
setlocal
cd /d %~dp0

if "%SILICONFLOW_API_KEY%"=="" (
  echo [WARN] SILICONFLOW_API_KEY not set. The OCR call will fail until you set it.
)

start "" cmd /c "timeout /t 2 >nul & start http://127.0.0.1:8090"
uv run uvicorn apps.bazi_ocr_ui.app:app --host 0.0.0.0 --port 8090 --reload
