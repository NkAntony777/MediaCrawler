#!/bin/bash
set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_DIR/../OCR-result"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 开始备份..."

if [ ! -d "$BACKUP_DIR" ]; then
    git clone https://github.com/NkAntony777/OCR-result.git "$BACKUP_DIR"
fi

# 复制数据
cp -u "$PROJECT_DIR/data_enriched/bili/json"/search_comments_*.json "$BACKUP_DIR/bili/json/" 2>/dev/null || true
cp -u "$PROJECT_DIR/data/bili/json"/search_comments_*.json "$BACKUP_DIR/bili/original/" 2>/dev/null || true

# 复制最新代码
cp -u "$PROJECT_DIR/apps/bazi_ocr_ui/app.py" "$BACKUP_DIR/apps/bazi_ocr_ui/" 2>/dev/null || true

cd "$BACKUP_DIR"
if git diff --quiet && git diff --cached --quiet; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 无变更"
else
    git add .
    git commit -m "自动备份 $(date '+%Y-%m-%d %H:%M:%S')"
    git push origin main
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 备份完成"
fi
