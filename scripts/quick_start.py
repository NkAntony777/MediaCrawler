#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MediaCrawler 快速启动脚本
同时启动后端API和前端Web UI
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
╚══════════════════════════════════════════════════════════╝
{Colors.END}
""")

def run_api():
    """运行后端API"""
    print(f"{Colors.BLUE}[1/3] 正在启动后端API...{Colors.END}")
    print(f"{Colors.YELLOW}    API地址: http://localhost:8080{Colors.END}\n")
    
    cmd = ["uv", "run", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8080", "--reload"]
    return subprocess.Popen(cmd, cwd=str(Path(__file__).parent.parent))

def run_webui():
    """运行Web UI"""
    webui_dir = Path(__file__).parent.parent / "apps" / "webui_new"
    if not webui_dir.exists():
        webui_dir = Path(__file__).parent.parent / "webui_new"
    
    # 检查依赖
    if not (webui_dir / "node_modules").exists():
        print(f"{Colors.YELLOW}[首次运行] 正在安装前端依赖...{Colors.END}")
        result = subprocess.run(["npm", "install"], cwd=str(webui_dir), capture_output=True)
        if result.returncode != 0:
            print(f"{Colors.RED}[错误] 依赖安装失败{Colors.END}")
            print(result.stderr.decode())
            return None
    
    print(f"{Colors.BLUE}[2/3] 正在启动Web UI...{Colors.END}")
    print(f"{Colors.YELLOW}    Web UI地址: http://localhost:3000{Colors.END}\n")
    
    cmd = ["npm", "run", "dev"]
    return subprocess.Popen(cmd, cwd=str(webui_dir))

def open_browser():
    """延迟打开浏览器"""
    time.sleep(5)
    webbrowser.open("http://localhost:3000")

def main():
    print_banner()
    
    root_dir = Path(__file__).parent.parent
    os.chdir(root_dir)
    
    # 检查环境
    print(f"{Colors.BLUE}[检查环境]{Colors.END}")
    
    # 检查Node.js
    try:
        result = subprocess.run(["node", "--version"], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}  ✓ Node.js {result.stdout.strip()}{Colors.END}")
        else:
            raise FileNotFoundError
    except FileNotFoundError:
        print(f"{Colors.RED}  ✗ Node.js 未安装{Colors.END}")
        print(f"{Colors.YELLOW}    请访问 https://nodejs.org/ 下载安装{Colors.END}")
        input("\n按回车退出...")
        return
    
    # 检查Python
    print(f"{Colors.GREEN}  ✓ Python {sys.version.split()[0]}{Colors.END}")
    
    print()
    
    # 启动API
    api_process = run_api()
    
    # 等待API启动
    print(f"{Colors.BLUE}[等待API启动...]{Colors.END}\n")
    time.sleep(3)
    
    # 启动Web UI
    webui_process = run_webui()
    if not webui_process:
        api_process.terminate()
        input("\n按回车退出...")
        return
    
    # 打开浏览器
    browser_thread = threading.Thread(target=open_browser)
    browser_thread.daemon = True
    browser_thread.start()
    
    print(f"{Colors.CYAN}{'='*50}{Colors.END}")
    print(f"{Colors.GREEN}  所有服务已启动！{Colors.END}")
    print(f"{Colors.CYAN}{'='*50}{Colors.END}\n")
    print(f"{Colors.BOLD}访问地址:{Colors.END}")
    print(f"  Web UI:    http://localhost:3000")
    print(f"  API文档:   http://localhost:8080/docs\n")
    print(f"{Colors.YELLOW}提示: 按 Ctrl+C 停止所有服务{Colors.END}\n")
    
    try:
        # 等待任意进程结束
        while True:
            api_status = api_process.poll()
            webui_status = webui_process.poll()
            
            if api_status is not None:
                print(f"{Colors.RED}[!] API服务已停止{Colors.END}")
                webui_process.terminate()
                break
                
            if webui_status is not None:
                print(f"{Colors.RED}[!] Web UI服务已停止{Colors.END}")
                api_process.terminate()
                break
                
            time.sleep(1)
    except KeyboardInterrupt:
        print(f"\n{Colors.YELLOW}[!] 正在停止所有服务...{Colors.END}")
        api_process.terminate()
        webui_process.terminate()
        time.sleep(1)
        print(f"{Colors.GREEN}[✓] 已停止{Colors.END}")

if __name__ == "__main__":
    main()
