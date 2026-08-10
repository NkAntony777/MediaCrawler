# MediaCrawler Web UI - 启动指南

## 🔴 问题原因

你遇到的错误通常是：**后端API服务没有启动** 或 **前端构建产物缺失**

合并后的架构:Web UI、API、八字OCR 统一由后端服务(端口8080)提供,不再需要单独的前端 dev server。

---

## ✅ 解决方案（3种方式）

### 方式一：一键启动脚本（推荐）

**Windows用户：**
```bash
双击运行：start_all.bat
```

或在命令行运行：
```bash
start_all.bat
```

**Mac/Linux用户：**
```bash
python3 scripts/quick_start.py
```

这会启动：
- 后端服务 (`http://localhost:8080`) —— 同时托管 Web UI / API / 八字OCR

---

### 方式二：命令行启动

```bash
uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload
```

看到类似下面的输出表示启动成功：
```
INFO:     Uvicorn running on http://0.0.0.0:8080
```

打开浏览器访问：`http://localhost:8080`

---

### 方式三：使用Python启动器

```bash
python scripts/launch_webui.py
```

---

## 🔧 前端源码修改后如何重新构建

前端源码位于 `apps/webui_new/`。修改后需要重新构建，产物输出到 `api/webui/` 由后端托管：

```bash
cd apps/webui_new
npm install        # 首次运行需要
npm run build
```

---

## 🔧 常见问题

### Q1: 提示 "ECONNREFUSED 127.0.0.1:8080"

**原因：** 后端API没有启动

**解决：** 先运行 `start_all.bat` 或手动启动后端

---

### Q2: 打开 `http://localhost:8080` 显示空白页

**原因：** 前端构建产物缺失（api/webui 目录为空或未构建）

**解决：** 执行 `cd apps/webui_new && npm run build`

---

### Q3: 端口8080被占用

**解决：** 修改 `api/main.py` 最后一行：
```python
uvicorn.run(app, host="0.0.0.0", port=8081)  # 改为其他端口
```

---

### Q4: 提示 "Cannot find module"

**解决：** 安装前端依赖
```bash
cd apps/webui_new
npm install
```

---

## 🖥️ 启动后的界面

启动成功后，打开 `http://localhost:8080` 你将看到：

1. **开始爬取** - 配置和启动爬虫
2. **实时日志** - 查看运行日志
3. **数据管理** - 管理爬取的数据文件
4. **设置** - 配置参数
5. **八字 OCR** - 批量图片八字识别 (`http://localhost:8080/ocr`)

---

## 🎯 使用B站评论图片爬取功能

1. 确保后端已启动
2. 访问 `http://localhost:8080`
3. 选择平台：**Bilibili**
4. 配置关键词
5. 开启"爬取评论数据"
6. 设置过滤模式为"仅爬取带图片的评论"
7. 点击"启动爬虫"

---

## 🆘 还是无法启动？

请检查以下几点：

1. **Python环境是否正常？**
   ```bash
   uv --version
   ```

2. **端口是否被占用？**
   - 8080 (后端服务)

3. **前端构建产物是否存在？**
   - 检查 `api/webui/index.html` 是否存在，不存在则执行 `npm run build`

4. **查看详细错误信息**
   在启动脚本的命令行窗口中查看完整的错误输出

---

**快速诊断命令：**

```bash
# 1. 测试后端API是否运行
curl http://localhost:8080/api/health

# 正常应该返回: {"status":"ok"}

# 2. 检查端口占用
# Windows:
netstat -ano | findstr 8080

# Mac/Linux:
lsof -i :8080
```

---

**如果还有问题，请提供以下信息：**
1. 运行的是什么命令？
2. 完整的错误信息是什么？
3. Python版本 (`python --version`)
