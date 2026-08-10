#!/bin/bash
# 自动备份循环脚本 - 每30分钟备份一次
# 用法: nohup ./scripts/auto_backup_loop.sh &

INTERVAL=1800  # 30分钟

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 自动备份已启动，间隔: ${INTERVAL}秒"

while true; do
    sleep $INTERVAL
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 执行定时备份..."
    bash "$(dirname "$0")/backup_ocr.sh" || echo "备份失败"
done
