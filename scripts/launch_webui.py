#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MediaCrawler Web UI 统一启动器
一键启动后端API和前端Web UI
"""

import os
import sys
import subprocess
import webbrowser
import time
import threading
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
║   自动启动后端API + 前端Web UI                          ║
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
        except:
            time.sleep(1)
    return False

def main():
    print_banner()
    
    # 获取项目根目录
    root_dir = Path(__file__).parent.parent.absolute()
    webui_dir = root_dir / 'apps' / 'webui_new'
    if not webui_dir.exists():
        webui_dir = root_dir / 'webui_new'
    
    print(f"{Colors.BLUE}[1/5] 正在检查环境...{Colors.END}\n")
    
    # 检查Node.js
    try:
        result = subprocess.run(['node', '--version'], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}[✓] Node.js {result.stdout.strip()}{Colors.END}")
        else:
            raise FileNotFoundError
    except FileNotFoundError:
        print(f"{Colors.FAIL}[✗] 未检测到 Node.js，请先安装{Colors.END}")
        print(f"{Colors.WARNING}下载地址: https://nodejs.org/{Colors.END}")
        input("\n按回车键退出...")
        return
    
    # 检查Python
    print(f"{Colors.GREEN}[✓] Python {sys.version.split()[0]}{Colors.END}")
    
    print(f"\n{Colors.BLUE}[2/5] 正在启动后端API服务...{Colors.END}")
    print(f"{Colors.WARNING}   服务将启动在 http://localhost:8000{Colors.END}\n")
    
    # 启动后端API
    api_env = os.environ.copy()
    api_env['PYTHONUNBUFFERED'] = '1'
    
    if sys.platform == 'win32':
        api_cmd = f'start "MediaCrawler API" cmd /k "cd /d {root_dir} && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload"'
    else:
        api_cmd = f'cd {root_dir} && uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload'
    
    api_process = run_command(api_cmd, env=api_env)
    
    # 等待API启动
    print(f"{Colors.BLUE}[3/5] 等待API服务启动...{Colors.END}")
    if check_service('http://localhost:8000/api/crawler/status'):
        print(f"{Colors.GREEN}[✓] API服务已启动{Colors.END}\n")
    else:
        print(f"{Colors.WARNING}[!] API服务启动较慢，继续等待...{Colors.END}\n")
    
    # 检查Web UI依赖
    print(f"{Colors.BLUE}[4/5] 检查Web UI依赖...{Colors.END}")
    if not (webui_dir / 'node_modules').exists():
        print(f"{Colors.WARNING}   首次运行，正在安装依赖...{Colors.END}")
        result = subprocess.run(
            ['npm', 'install'],
            cwd=webui_dir,
            capture_output=True,
            text=True
        )
        if result.returncode != 0:
            print(f"{Colors.FAIL}[✗] 依赖安装失败{Colors.END}")
            print(result.stderr)
            input("\n按回车键退出...")
            return
    print(f"{Colors.GREEN}[✓] 依赖已就绪{Colors.END}\n")
    
    # 启动Web UI
    print(f"{Colors.BLUE}[5/5] 正在启动Web UI...{Colors.END}")
    print(f"{Colors.WARNING}   服务将启动在 http://localhost:3000{Colors.END}\n")
    
    def open_browser():
        time.sleep(5)
        webbrowser.open('http://localhost:3000')
    
    browser_thread = threading.Thread(target=open_browser)
    browser_thread.daemon = True
    browser_thread.start()
    
    print(f"{Colors.CYAN}{'='*50}{Colors.END}")
    print(f"{Colors.GREEN}  所有服务已启动！{Colors.END}")
    print(f"{Colors.CYAN}{'='*50}{Colors.END}\n")
    
    print(f"{Colors.BOLD}访问地址:{Colors.END}")
    print(f"  Web UI:    http://localhost:3000")
    print(f"  API文档:   http://localhost:8000/docs\n")
    
    print(f"{Colors.WARNING}提示:{Colors.END}")
    print(f"  - Web UI窗口和API窗口已分别打开")
    print(f"  - 关闭窗口即可停止对应服务")
    print(f"  - 按 Ctrl+C 可以关闭此启动器\n")
    
    try:
        # 保持运行
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print(f"\n{Colors.WARNING}[!] 正在关闭所有服务...{Colors.END}")
        api_process.terminate()
        print(f"{Colors.GREEN}[✓] 已停止{Colors.END}")

if __name__ == '__main__':
    main()
