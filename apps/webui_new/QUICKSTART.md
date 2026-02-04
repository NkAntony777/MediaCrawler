# 快速启动指南

## 一步启动

### Windows

双击运行：
```
start_webui.bat
```

### Mac/Linux

在终端运行：
```bash
python3 start_webui.py
```

或：
```bash
chmod +x start_webui.py
./start_webui.py
```

---

## 手动启动（如果脚本失败）

### 1. 确保已安装 Node.js

打开命令行，输入：
```bash
node --version
```

如果显示版本号（如 v18.x.x），说明已安装。
如果未安装，请访问 https://nodejs.org/ 下载安装。

### 2. 安装依赖

```bash
cd apps/webui_new
npm install
```

### 3. 启动服务器

```bash
npm run dev
```

### 4. 打开浏览器

访问：http://localhost:3000

---

## 启动后端API

在另一个终端窗口中运行：

```bash
cd ..  # 回到 MediaCrawler 主目录
uv run python api/main.py
```

或：

```bash
python -m api.main
```

后端API将启动在 http://localhost:8000

---

## 使用B站评论图片爬取功能

### 1. 配置爬虫

1. 打开 Web UI (http://localhost:3000)
2. 选择平台：**Bilibili**
3. 爬取类型：**关键词搜索**
4. 输入关键词，如：`编程 Python`
5. 勾选：**爬取评论数据**

### 2. 配置评论过滤

在"评论过滤配置"区域：
- 过滤模式选择：**仅爬取带图片的评论**
- 这将只保存包含图片的评论

### 3. 启动爬虫

点击**启动爬虫**按钮

### 4. 查看结果

- 切换到"实时日志"页面查看进度
- 切换到"数据管理"页面下载数据

### 5. 数据格式

爬取的数据将包含 `pictures` 字段：
```json
{
  "comment_id": "123456",
  "content": "求资料",
  "pictures": "https://i0.hdslb.com/xxx.jpg,https://i0.hdslb.com/yyy.jpg"
}
```

---

## 常见问题

### Q: 启动脚本提示找不到Node.js
A: 请先安装 Node.js：https://nodejs.org/

### Q: npm install 很慢
A: 可以使用淘宝镜像：
```bash
npm config set registry https://registry.npmmirror.com
npm install
```

### Q: 页面显示"无法连接"
A: 请确保后端API已启动（端口8000）

### Q: 端口3000被占用
A: 修改 `vite.config.ts` 中的 port 为其他端口

---

## 需要帮助？

查看详细文档：
- [README.md](README.md) - 完整使用说明
- [IMPLEMENTATION_SUMMARY.md](../docs/IMPLEMENTATION_SUMMARY.md) - 功能实现文档
