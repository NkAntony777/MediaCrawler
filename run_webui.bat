@echo off
echo ===================================================
echo Starting MediaCrawler Web UI...
echo ===================================================
echo.
echo 1. Opening default browser...
start "" "http://localhost:8080"
echo.
echo 2. Starting backend server...
echo    (Press Ctrl+C to stop the server)
echo.
uv run python -m api.main
pause
