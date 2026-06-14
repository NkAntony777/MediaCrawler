# MediaCrawler Web UI - 启动指南

## 🔴 问题原因

你遇到的错误是因为：**后端API服务没有启动**

前端Web UI需要连接到后端API（端口8080）才能正常工作。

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

这会同时启动：
- 后端API (http://localhost:8080)
- 前端Web UI (http://localhost:3000)

---

### 方式二：分别启动（手动控制）

#### 第1步：启动后端API

**Windows:**
```bash
双击：start_api.bat
```

或在命令行：
```bash
uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload
```

**Mac/Linux:**
```bash
uv run uvicorn api.main:app --host 0.0.0.0 --port 8080 --reload
```

看到类似下面的输出表示启动成功：
```
INFO:     Uvicorn running on http://0.0.0.0:8080
```

#### 第2步：启动前端Web UI

在**新的命令行窗口**中运行：

```bash
cd webui_new
npm install        # 首次运行需要
npm run dev
```

看到类似下面的输出表示启动成功：
```
  VITE v5.4.21  ready in xxx ms

  ➜  Local:   http://localhost:3000/
```

#### 第3步：访问Web UI

打开浏览器访问：http://localhost:3000

---

### 方式三：使用Python启动器

```bash
python scripts/launch_webui.py
```

这将尝试同时启动前后端服务。

---

## 📝 正确的启动顺序

```
1. 确保已安装 Node.js (https://nodejs.org/)
   ↓
2. 启动后端API (端口8080)
   - Windows: 双击 start_api.bat
   - Mac/Linux: uv run python -m uvicorn api.main:app --port 8080
   ↓
3. 等待3秒，看到 "Uvicorn running" 提示
   ↓
4. 启动前端Web UI (端口3000)
   - cd webui_new
   - npm install (首次)
   - npm run dev
   ↓
5. 访问 http://localhost:3000
```

---

## 🔧 常见问题

### Q1: 提示 "ECONNREFUSED 127.0.0.1:8080"

**原因：** 后端API没有启动

**解决：** 先运行 `start_api.bat` 启动后端

---

### Q2: 提示 "Failed to execute 'json' on 'Response'"

**原因：** 后端API没有返回正确的JSON数据（通常是服务未启动）

**解决：** 先启动后端API

---

### Q3: 端口8080被占用

**解决：** 修改 `api/main.py` 最后一行：
```python
uvicorn.run(app, host="0.0.0.0", port=8081)  # 改为其他端口
```

同时修改 `webui_new/vite.config.ts`：
```typescript
target: 'http://127.0.0.1:8081',  // 改为相同端口
```

---

### Q4: 提示 "Cannot find module"

**解决：** 安装前端依赖
```bash
cd webui_new
npm install
```

---

## 🖥️ 启动后的界面

启动成功后，打开 http://localhost:3000 你将看到：

1. **爬虫控制中心** - 配置和启动爬虫
2. **实时日志** - 查看运行日志
3. **数据管理** - 管理爬取的数据文件
4. **设置** - 配置参数

---

## 🎯 使用B站评论图片爬取功能

1. 确保前后端都已启动
2. 访问 http://localhost:3000
3. 选择平台：**Bilibili**
4. 配置关键词
5. 开启"爬取评论数据"
6. 设置过滤模式为"仅爬取带图片的评论"
7. 点击"启动爬虫"

---

## 🆘 还是无法启动？

请检查以下几点：

1. **Node.js是否安装？**
   ```bash
   node --version
   ```
   应该显示版本号，如 v18.x.x

2. **Python环境是否正常？**
   ```bash
   uv --version
   ```

3. **端口是否被占用？**
   - 8080 (后端API)
   - 3000 (前端Web UI)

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
3. Node.js版本 (`node --version`)
4. Python版本 (`python --version`)
