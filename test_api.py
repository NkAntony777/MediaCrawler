#!/usr/bin/env python3
"""
API功能测试脚本
测试数据管理的预览和删除API
"""

import requests
import sys

BASE_URL = "http://localhost:8080/api"

def test_health():
    """测试健康检查"""
    try:
        r = requests.get(f"{BASE_URL}/health", timeout=5)
        if r.status_code == 200:
            print("✓ API服务运行正常")
            return True
        else:
            print(f"✗ API返回异常状态码: {r.status_code}")
            return False
    except Exception as e:
        print(f"✗ 无法连接API: {e}")
        print("  请确保后端服务已启动: uv run uvicorn api.main:app --port 8080")
        return False

def test_list_files():
    """测试获取文件列表"""
    try:
        r = requests.get(f"{BASE_URL}/data/files", timeout=10)
        if r.status_code == 200:
            data = r.json()
            files = data.get('files', [])
            print(f"✓ 获取文件列表成功，共 {len(files)} 个文件")
            for f in files[:3]:
                print(f"  - {f['name']} ({f.get('record_count', '-')} 条记录)")
            return files
        else:
            print(f"✗ 获取文件列表失败: {r.status_code}")
            return []
    except Exception as e:
        print(f"✗ 获取文件列表出错: {e}")
        return []

def test_preview_file(file_path):
    """测试预览文件"""
    try:
        r = requests.get(f"{BASE_URL}/data/files/{file_path}?preview=true&limit=5", timeout=10)
        if r.status_code == 200:
            data = r.json()
            total = data.get('total', 0)
            preview_data = data.get('data', [])
            print(f"✓ 预览文件成功，共 {total} 条记录，预览前 {len(preview_data)} 条")
            return True
        else:
            print(f"✗ 预览文件失败: {r.status_code}")
            print(f"  错误: {r.text}")
            return False
    except Exception as e:
        print(f"✗ 预览文件出错: {e}")
        return False

def test_download_file(file_path):
    """测试下载文件"""
    try:
        r = requests.get(f"{BASE_URL}/data/download/{file_path}", timeout=10)
        if r.status_code == 200:
            content_length = len(r.content)
            print(f"✓ 下载文件成功，大小: {content_length} bytes")
            return True
        else:
            print(f"✗ 下载文件失败: {r.status_code}")
            return False
    except Exception as e:
        print(f"✗ 下载文件出错: {e}")
        return False

def main():
    print("="*50)
    print("MediaCrawler API 功能测试")
    print("="*50)
    print()
    
    # 1. 测试健康检查
    print("1. 测试API健康状态...")
    if not test_health():
        sys.exit(1)
    print()
    
    # 2. 测试获取文件列表
    print("2. 测试获取文件列表...")
    files = test_list_files()
    if not files:
        print("  没有找到数据文件，请先运行爬虫")
        print()
    else:
        print()
        
        # 3. 测试预览第一个文件
        print("3. 测试预览文件...")
        test_preview_file(files[0]['path'])
        print()
        
        # 4. 测试下载第一个文件
        print("4. 测试下载文件...")
        test_download_file(files[0]['path'])
        print()
    
    print("="*50)
    print("测试完成!")
    print("="*50)

if __name__ == "__main__":
    main()
