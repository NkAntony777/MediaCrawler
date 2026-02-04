#!/usr/bin/env python3
"""
API服务启动脚本
"""
import subprocess
import sys

cmd = [
    "uv", "run", "uvicorn", 
    "api.main:app", 
    "--host", "0.0.0.0", 
    "--port", "8080", 
    "--reload"
]

print("正在启动 MediaCrawler API 服务...")
print("服务将运行在: http://localhost:8080")
print("按 Ctrl+C 停止服务\n")

try:
    subprocess.run(cmd)
except KeyboardInterrupt:
    print("\n服务已停止")
