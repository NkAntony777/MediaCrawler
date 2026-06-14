#!/usr/bin/env python3
"""
安装验证脚本
检查所有组件是否正确安装和配置
"""

import os
import sys
import subprocess
from pathlib import Path

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    END = '\033[0m'

def check_command(cmd, name):
    """检查命令是否存在"""
    try:
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}✓{Colors.END} {name}: {result.stdout.strip()}")
            return True
    except FileNotFoundError:
        pass
    print(f"{Colors.RED}✗{Colors.END} {name} 未找到")
    return False

def check_file(path, name):
    """检查文件是否存在"""
    if Path(path).exists():
        print(f"{Colors.GREEN}✓{Colors.END} {name}")
        return True
    else:
        print(f"{Colors.RED}✗{Colors.END} {name} 未找到")
        return False

def check_directory(path, name):
    """检查目录是否存在"""
    if Path(path).is_dir():
        files = list(Path(path).glob('*'))
        print(f"{Colors.GREEN}✓{Colors.END} {name} ({len(files)} 个文件)")
        return True
    else:
        print(f"{Colors.RED}✗{Colors.END} {name} 未找到")
        return False

def main():
    print(f"{Colors.BLUE}{'='*60}{Colors.END}")
    print(f"{Colors.BLUE}  MediaCrawler Pro - 安装验证{Colors.END}")
    print(f"{Colors.BLUE}{'='*60}{Colors.END}\n")
    
    root_dir = Path(__file__).parent.parent
    os.chdir(root_dir)
    webui_dir = Path("apps") / "webui_new"
    if not webui_dir.exists():
        webui_dir = Path("webui_new")
    webui_dir_display = str(webui_dir)
    
    all_ok = True
    
    # 1. 检查环境
    print("1. 检查环境依赖")
    print("-" * 40)
    all_ok &= check_command(["python", "--version"], "Python")
    all_ok &= check_command(["node", "--version"], "Node.js")
    all_ok &= check_command(["uv", "--version"], "UV")
    print()
    
    # 2. 检查后端文件
    print("2. 检查后端文件")
    print("-" * 40)
    all_ok &= check_file("api/main.py", "API入口文件")
    all_ok &= check_file("api/routers/crawler.py", "Crawler路由")
    all_ok &= check_file("api/routers/data.py", "Data路由")
    all_ok &= check_file("api/routers/config.py", "Config路由")
    all_ok &= check_directory("config", "配置目录")
    print()
    
    # 3. 检查前端文件
    print("3. 检查前端文件")
    print("-" * 40)
    all_ok &= check_file(str(webui_dir / "package.json"), "前端package.json")
    all_ok &= check_directory(str(webui_dir / "src"), "前端源码目录")
    all_ok &= check_directory(str(webui_dir / "src" / "pages"), "前端页面目录")
    
    # 检查node_modules
    if (webui_dir / "node_modules").exists():
        print(f"{Colors.GREEN}✓{Colors.END} 前端依赖已安装")
    else:
        print(f"{Colors.YELLOW}!{Colors.END} 前端依赖未安装，请运行: cd {webui_dir_display} && npm install")
    print()
    
    # 4. 检查数据库模型
    print("4. 检查数据库模型")
    print("-" * 40)
    try:
        with open("database/models.py", "r", encoding="utf-8") as f:
            content = f.read()
            if "pictures" in content:
                print(f"{Colors.GREEN}✓{Colors.END} 数据库模型已包含 pictures 字段")
            else:
                print(f"{Colors.RED}✗{Colors.END} 数据库模型缺少 pictures 字段")
                all_ok = False
    except Exception as e:
        print(f"{Colors.RED}✗{Colors.END} 无法读取数据库模型: {e}")
        all_ok = False
    print()
    
    # 5. 检查过滤机制
    print("5. 检查过滤机制")
    print("-" * 40)
    try:
        with open("store/bilibili/__init__.py", "r", encoding="utf-8") as f:
            content = f.read()
            checks = [
                ("_should_save_comment", "过滤函数"),
                ("image_only", "图片过滤模式"),
                ("text_match", "文字过滤模式"),
                ("COMMENT_FILTER_MODE", "过滤配置"),
            ]
            for keyword, desc in checks:
                if keyword in content:
                    print(f"{Colors.GREEN}✓{Colors.END} {desc}")
                else:
                    print(f"{Colors.RED}✗{Colors.END} {desc} 未找到")
                    all_ok = False
    except Exception as e:
        print(f"{Colors.RED}✗{Colors.END} 无法读取过滤机制: {e}")
        all_ok = False
    print()
    
    # 6. 检查启动脚本
    print("6. 检查启动脚本")
    print("-" * 40)
    check_file("start_all.bat", "一键启动脚本(Windows)")
    check_file("start_api.bat", "API启动脚本")
    check_file("scripts/quick_start.py", "快速启动脚本")
    check_file("scripts/launch_webui.py", "统一启动器")
    print()
    
    # 7. 检查数据目录
    print("7. 检查数据目录")
    print("-" * 40)
    if Path("data").exists():
        subdirs = [d for d in Path("data").iterdir() if d.is_dir()]
        print(f"{Colors.GREEN}✓{Colors.END} 数据目录存在 ({len(subdirs)} 个子目录)")
        for subdir in subdirs:
            json_files = list(subdir.glob("json/*.json"))
            if json_files:
                print(f"  - {subdir.name}: {len(json_files)} 个JSON文件")
    else:
        print(f"{Colors.YELLOW}!{Colors.END} 数据目录不存在，运行爬虫后将自动创建")
    print()
    
    # 总结
    print(f"{Colors.BLUE}{'='*60}{Colors.END}")
    if all_ok:
        print(f"{Colors.GREEN}✓ 所有检查通过！{Colors.END}")
        print("\n你可以开始使用了:")
        print("  1. 启动后端: start_api.bat")
        print(f"  2. 启动前端: cd {webui_dir_display} && npm run dev")
        print("  3. 访问: http://localhost:3000")
    else:
        print(f"{Colors.RED}✗ 部分检查未通过{Colors.END}")
        print("\n请根据上面的提示修复问题")
    print(f"{Colors.BLUE}{'='*60}{Colors.END}")

if __name__ == "__main__":
    main()
