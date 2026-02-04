#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MediaCrawler Web UI 启动脚本
支持 Windows/Linux/Mac
"""

import os
import sys
import subprocess
import webbrowser
import time
import signal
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
    """打印启动横幅"""
    print(f"""
{Colors.CYAN}{Colors.BOLD}
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║           MediaCrawler Pro - Web UI 启动器              ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
{Colors.END}
""")

def check_nodejs():
    """检查Node.js是否安装"""
    try:
        result = subprocess.run(['node', '--version'], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}[✓] 检测到 Node.js {result.stdout.strip()}{Colors.END}")
            return True
    except FileNotFoundError:
        pass
    
    print(f"{Colors.FAIL}[✗] 错误: 未检测到 Node.js{Colors.END}")
    print(f"{Colors.WARNING}请访问 https://nodejs.org/ 下载并安装 Node.js{Colors.END}")
    return False

def install_dependencies():
    """安装npm依赖"""
    if os.path.exists('node_modules'):
        print(f"{Colors.BLUE}[2/4] 依赖已安装，跳过安装步骤{Colors.END}")
        return True
    
    print(f"{Colors.BLUE}[2/4] 首次运行，正在安装依赖...{Colors.END}")
    print(f"{Colors.WARNING}这可能需要几分钟时间，请耐心等待...{Colors.END}")
    
    try:
        result = subprocess.run(
            ['npm', 'install'],
            capture_output=True,
            text=True,
            encoding='utf-8'
        )
        if result.returncode == 0:
            print(f"{Colors.GREEN}[✓] 依赖安装完成{Colors.END}")
            return True
        else:
            print(f"{Colors.FAIL}[✗] 依赖安装失败{Colors.END}")
            print(result.stderr)
            return False
    except Exception as e:
        print(f"{Colors.FAIL}[✗] 安装出错: {e}{Colors.END}")
        return False

def start_server():
    """启动开发服务器"""
    print(f"{Colors.BLUE}[3/4] 正在启动开发服务器...{Colors.END}\n")
    
    print(f"{Colors.CYAN}{'='*50}{Colors.END}")
    print(f"{Colors.GREEN}  启动成功后，将自动打开浏览器访问:{Colors.END}")
    print(f"{Colors.BOLD}  http://localhost:3000{Colors.END}")
    print(f"{Colors.CYAN}{'='*50}{Colors.END}\n")
    
    print(f"{Colors.WARNING}提示: 按 Ctrl+C 停止服务器{Colors.END}\n")
    
    # 延迟打开浏览器
    def open_browser():
        time.sleep(3)
        webbrowser.open('http://localhost:3000')
    
    import threading
    browser_thread = threading.Thread(target=open_browser)
    browser_thread.daemon = True
    browser_thread.start()
    
    try:
        # 启动npm run dev
        process = subprocess.Popen(
            ['npm', 'run', 'dev'],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding='utf-8',
            bufsize=1
        )
        
        # 实时输出日志
        for line in process.stdout:
            print(line, end='')
        
        process.wait()
        
        if process.returncode != 0:
            print(f"{Colors.FAIL}[✗] 服务器异常退出{Colors.END}")
            return False
            
    except KeyboardInterrupt:
        print(f"\n{Colors.WARNING}[!] 收到停止信号，正在关闭服务器...{Colors.END}")
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
        print(f"{Colors.GREEN}[✓] 服务器已停止{Colors.END}")
        return True
    except Exception as e:
        print(f"{Colors.FAIL}[✗] 启动出错: {e}{Colors.END}")
        return False

def main():
    """主函数"""
    print_banner()
    
    # 切换到脚本所在目录
    script_dir = Path(__file__).parent.absolute()
    os.chdir(script_dir)
    
    print(f"{Colors.BLUE}[1/4] 检查环境...{Colors.END}\n")
    
    # 检查Node.js
    if not check_nodejs():
        input("\n按回车键退出...")
        sys.exit(1)
    
    print()
    
    # 安装依赖
    if not install_dependencies():
        input("\n按回车键退出...")
        sys.exit(1)
    
    print()
    
    # 启动服务器
    start_server()
    
    print(f"\n{Colors.CYAN}感谢使用 MediaCrawler Pro!{Colors.END}")
    input("按回车键退出...")

if __name__ == '__main__':
    main()
