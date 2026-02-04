# Bazi OCR UI

Standalone UI for extracting bazi pillars and gender from image comments using SiliconFlow OCR models.

## Setup

1) Set environment variables:
- `SILICONFLOW_API_KEY` (required)
- `SILICONFLOW_API_BASE` (optional, default `https://api.siliconflow.cn/v1`)

You can put them in `.env` at the project root or `apps/bazi_ocr_ui/.env`.

2) Run:
```bash
uv run uvicorn apps.bazi_ocr_ui.app:app --host 0.0.0.0 --port 8090 --reload
```

Or use the one-click script:
```bash
start_bazi_ocr_ui.bat
```

3) Open:
```
http://127.0.0.1:8090
```

## Notes
- Source files read from `data/bili/json`.
- Enriched files are written to `data_enriched/bili/json` (originals unchanged).
- Supported models (configurable in UI):
  - `Qwen/Qwen3-VL-32B-Instruct` (primary)
  - `zai-org/GLM-4.6V` (fallback)

## OCR Strategy
- Auto-crop the top half before OCR to reduce noise.
- If the primary model is used and any pillar is missing, the system retries once
  with the configured fallback model.

## Batch Automation
- Use the "Batch OCR" panel to process all images in a file.
- Supports pause/resume/stop, progress metrics, and API health status.
- Job states are persisted in `data_enriched/bili/ocr_jobs.json`.
- Resume is supported by rerunning a job with "Only Missing" enabled.
- Open "Job Details" to view a dedicated status page for any job.
- Export failed items as JSON/CSV from the Batch panel.
- Retry failed items only using the "Retry Failed" button.
