#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MediaCrawler 快速启动脚本
一键启动后端服务(Web UI / API / 八字OCR 均由 8080 提供)
"""

import os
import sys
import subprocess
import time
import threading
import webbrowser
from pathlib import Path

# 颜色输出
class Colors:
    GREEN = '\033[92m'
    BLUE = '\033[94m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    CYAN = '\033[96m'
    END = '\033[0m'
    BOLD = '\033[1m'

def print_banner():
    print(f"""
{Colors.CYAN}{Colors.BOLD}
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║              MediaCrawler Pro - 快速启动器              ║
║                                                          ║
║   Web UI + API + 八字OCR 统一由后端服务提供            ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
{Colors.END}
""")

def run_api():
    """运行后端API(托管前端与八字OCR)"""
    print(f"{Colors.BLUE}[1/2] 正在启动后端服务...{Colors.END}")
    print(f"{Colors.YELLOW}    服务地址: http://localhost:8080{Colors.END}\n")

    cmd = ["uv", "run", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8080", "--reload"]
    return subprocess.Popen(cmd, cwd=str(Path(__file__).parent.parent))

def open_browser():
    """延迟打开浏览器"""
    time.sleep(5)
    webbrowser.open("http://localhost:8080")

def main():
    print_banner()

    root_dir = Path(__file__).parent.parent
    os.chdir(root_dir)

    # 检查环境
    print(f"{Colors.BLUE}[检查环境]{Colors.END}")

    # 检查Python
    try:
        result = subprocess.run(["python", "--version"], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}  ✓ Python {result.stdout.strip()}{Colors.END}")
        else:
            raise FileNotFoundError
    except FileNotFoundError:
        print(f"{Colors.RED}  ✗ Python 未安装{Colors.END}")
        input("\n按回车退出...")
        return

    print()

    # 启动API
    api_process = run_api()

    # 等待API启动
    print(f"{Colors.BLUE}[等待服务启动...]{Colors.END}\n")
    time.sleep(3)

    # 打开浏览器
    browser_thread = threading.Thread(target=open_browser)
    browser_thread.daemon = True
    browser_thread.start()

    print(f"{Colors.CYAN}{'='*50}{Colors.END}")
    print(f"{Colors.GREEN}  服务已启动！{Colors.END}")
    print(f"{Colors.CYAN}{'='*50}{Colors.END}\n")
    print(f"{Colors.BOLD}访问地址:{Colors.END}")
    print(f"  Web UI(首页):  http://localhost:8080")
    print(f"  八字OCR:       http://localhost:8080/ocr")
    print(f"  API文档:       http://localhost:8080/docs\n")
    print(f"{Colors.YELLOW}提示: 按 Ctrl+C 停止服务{Colors.END}\n")

    try:
        # 等待API进程结束
        while True:
            api_status = api_process.poll()

            if api_status is not None:
                print(f"{Colors.RED}[!] 服务已停止{Colors.END}")
                break
            time.sleep(1)
    except KeyboardInterrupt:
        print(f"\n{Colors.YELLOW}[!] 正在停止服务...{Colors.END}")
        api_process.terminate()
        print(f"{Colors.GREEN}[✓] 已停止{Colors.END}")

if __name__ == '__main__':
    main()
