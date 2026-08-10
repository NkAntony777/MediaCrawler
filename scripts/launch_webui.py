#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MediaCrawler Web UI 统一启动器
一键启动后端服务(Web UI / API / 八字OCR 均由 8080 提供)
"""

import os
import sys
import subprocess
import webbrowser
import time
from pathlib import Path

# 颜色输出
class Colors:
    HEADER = '\033[95m'
    BLUE = '\033[94m'
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    WARNING = '\033[93m'
    FAIL = '\033[91m'
    END = '\033[0m'
    BOLD = '\033[1m'

def print_banner():
    print(f"""
{Colors.CYAN}{Colors.BOLD}
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║         MediaCrawler Pro - 统一启动器                   ║
║                                                          ║
║   Web UI + API + 八字OCR 统一由后端服务提供            ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
{Colors.END}
""")

def run_command(cmd, cwd=None, env=None):
    """运行命令并返回进程"""
    if sys.platform == 'win32':
        return subprocess.Popen(
            cmd,
            cwd=cwd,
            env=env,
            shell=True,
            creationflags=subprocess.CREATE_NEW_CONSOLE
        )
    else:
        return subprocess.Popen(
            cmd,
            cwd=cwd,
            env=env,
            shell=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )

def check_service(url, max_retries=30):
    """检查服务是否启动"""
    import urllib.request
    for i in range(max_retries):
        try:
            urllib.request.urlopen(url, timeout=1)
            return True
        except Exception:
            time.sleep(1)
    return False

def main():
    print_banner()

    # 获取项目根目录
    root_dir = Path(__file__).parent.parent.absolute()

    print(f"{Colors.BLUE}[1/3] 检查环境...{Colors.END}\n")

    # 检查Python
    try:
        result = subprocess.run(['python', '--version'], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}[✓] Python {result.stdout.strip()}{Colors.END}")
        else:
            raise FileNotFoundError
    except FileNotFoundError:
        print(f"{Colors.FAIL}[✗] 未检测到 Python，请先安装{Colors.END}")
        input("\n按回车键退出...")
        return

    print(f"\n{Colors.BLUE}[2/3] 正在启动后端服务...{Colors.END}")
    print(f"{Colors.WARNING}   服务将启动在 http://localhost:8080{Colors.END}\n")

    # 启动后端API(托管 Web UI + 八字OCR)
    api_env = os.environ.copy()
    api_env['PYTHONUNBUFFERED'] = '1'

    if sys.platform == 'win32':
        api_cmd = f'start "MediaCrawler API" cmd /k "cd /d {root_dir} && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload"'
    else:
        api_cmd = f'cd {root_dir} && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload'

    run_command(api_cmd, env=api_env)

    # 等待API启动
    print(f"{Colors.BLUE}[3/3] 等待服务启动...{Colors.END}")
    if check_service('http://localhost:8080/api/health'):
        print(f"{Colors.GREEN}[✓] 服务已启动{Colors.END}\n")
    else:
        print(f"{Colors.WARNING}[!] 服务启动较慢，继续等待...{Colors.END}\n")

    # 打开浏览器
    time.sleep(2)
    webbrowser.open('http://localhost:8080')

    print(f"{Colors.CYAN}{'='*50}{Colors.END}")
    print(f"{Colors.GREEN}  服务已启动！{Colors.END}")
    print(f"{Colors.CYAN}{'='*50}{Colors.END}\n")

    print(f"{Colors.BOLD}访问地址:{Colors.END}")
    print(f"  Web UI(首页):  http://localhost:8080")
    print(f"  八字OCR:       http://localhost:8080/ocr")
    print(f"  API文档:       http://localhost:8080/docs\n")

    print(f"{Colors.WARNING}提示:{Colors.END}")
    print(f"  - 后端窗口已打开，关闭窗口即可停止服务")
    print(f"  - 前端构建: cd apps/webui_new && npm run build\n")

    try:
        # 保持运行
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print(f"\n{Colors.WARNING}[!] 启动器退出，后端服务请手动关闭窗口{Colors.END}")

if __name__ == '__main__':
    main()
