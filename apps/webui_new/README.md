# MediaCrawler Pro - Web UI

全新的 MediaCrawler Web 控制界面，集成评论图片爬取和过滤功能。

## ✨ 功能特性

- 🎨 **现代化界面** - 全新的UI设计，支持深色/浅色主题
- 📺 **多平台支持** - Bilibili、小红书、抖音、快手、微博、贴吧、知乎
- 🖼️ **评论图片爬取** - 自动提取并保存B站评论中的图片
- 🔍 **智能过滤** - 支持只爬取带图片的评论或包含特定文字的图片
- 📊 **实时监控** - 实时查看爬虫状态和日志
- 💾 **数据管理** - 可视化管理爬取的数据文件
- 🔧 **灵活配置** - 支持多种数据存储格式和登录方式

## 🚀 快速开始

### 环境要求

- Node.js 18+ （必须）
- Python 3.9+ （用于后端API）

### 安装步骤

#### 方式一：使用启动脚本（推荐）

**Windows用户:**
```bash
cd apps/webui_new
start_webui.bat
```

**Linux/Mac用户:**
```bash
cd apps/webui_new
python3 start_webui.py
```

#### 方式二：手动安装

1. 安装依赖
```bash
cd apps/webui_new
npm install
```

2. 启动开发服务器
```bash
npm run dev
```

3. 打开浏览器访问 http://localhost:3000

#### 方式三：生产构建

```bash
npm run build
npm run preview
```

## 📖 使用指南

### 1. 基本爬取

1. 选择目标平台（如 Bilibili）
2. 选择爬取类型（搜索/详情/创作者）
3. 输入关键词或ID
4. 点击"启动爬虫"

### 2. 评论图片爬取（B站专享）

1. 选择平台为 Bilibili
2. 勾选"爬取评论数据"
3. 在"评论过滤配置"中选择：
   - **仅爬取带图片的评论** - 只保存包含图片的评论
4. 启动爬虫
5. 图片URL将保存在 `pictures` 字段中

### 3. 评论文字过滤

1. 选择过滤模式为"仅爬取包含特定文字的评论"
2. 输入关键词，如：`求资料,求链接,需要代码`
3. 支持多个关键词，用逗号分隔
4. 评论包含任一关键词时才会被保存

### 4. 查看日志

- 实时查看爬虫运行日志
- 支持按级别筛选（错误/警告/成功/信息）
- 支持导出日志文件

### 5. 数据管理

- 查看所有数据文件
- 按平台筛选
- 下载或删除数据文件

## 🔧 配置说明

### 基本配置

| 配置项 | 说明 |
|--------|------|
| 目标平台 | 选择要爬取的平台 |
| 爬取类型 | 搜索/详情/创作者 |
| 登录方式 | 二维码/手机号/Cookie |
| 数据格式 | JSON/CSV/Excel/数据库 |

### 评论配置

| 配置项 | 说明 |
|--------|------|
| 爬取评论 | 是否爬取评论数据 |
| 爬取二级回复 | 是否爬取评论的回复 |
| 评论过滤模式 | all/image_only/text_match |
| 过滤关键词 | text_match模式时使用 |

### 过滤模式说明

- **all** - 爬取所有评论（默认）
- **image_only** - 只爬取带图片的评论
- **text_match** - 只爬取包含特定文字的图片

## 📁 项目结构

```
webui_new/
├── src/
│   ├── components/      # 组件
│   ├── pages/          # 页面
│   │   ├── CrawlerPage.tsx    # 爬虫配置页
│   │   ├── LogsPage.tsx       # 日志页
│   │   ├── DataPage.tsx       # 数据管理页
│   │   └── SettingsPage.tsx   # 设置页
│   ├── api/            # API接口
│   ├── styles/         # 样式文件
│   └── main.tsx        # 入口文件
├── public/             # 静态资源
├── index.html          # HTML模板
├── package.json        # 项目配置
├── vite.config.ts      # Vite配置
└── README.md           # 使用说明
```

## 🔌 API接口

Web UI 需要连接后端API服务，默认端口为 8000。

### 启动后端API

在 MediaCrawler 主目录中运行：

```bash
# 启动API服务器
uv run python api/main.py

# 或
python -m api.main
```

API 服务启动后，Web UI 会自动连接到 `http://localhost:8000`

### API端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/crawler/start` | POST | 启动爬虫 |
| `/api/crawler/stop` | POST | 停止爬虫 |
| `/api/crawler/status` | GET | 获取状态 |
| `/api/crawler/logs` | GET | 获取日志 |
| `/ws/logs` | WebSocket | 实时日志 |

## 🛠️ 开发指南

### 技术栈

- **框架**: React 18 + TypeScript
- **构建工具**: Vite 5
- **路由**: React Router 6
- **图标**: Lucide React
- **样式**: CSS3 + CSS Variables

### 开发命令

```bash
# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview
```

### 自定义主题

编辑 `src/styles/index.css` 中的 CSS 变量：

```css
:root {
  --primary-color: #3b82f6;    /* 主题色 */
  --success-color: #10b981;    /* 成功色 */
  --error-color: #ef4444;      /* 错误色 */
  /* ... */
}
```

## ⚠️ 注意事项

1. **必须先启动后端API** - Web UI 依赖后端API服务
2. **Node.js版本** - 需要 18+ 版本
3. **首次运行较慢** - 需要下载依赖包
4. **端口冲突** - 默认使用 3000 端口，如果被占用请修改 `vite.config.ts`

## 🔗 相关链接

- [MediaCrawler 主项目](https://github.com/NanmiCoder/MediaCrawler)
- [后端API文档](../docs/IMPLEMENTATION_SUMMARY.md)
- [评论过滤功能文档](../docs/webui_filter_feature.md)

## 📝 更新日志

### v2.0.0 (2026-01-28)

- ✨ 全新UI设计
- 🖼️ 支持B站评论图片爬取
- 🔍 支持评论过滤功能
- 📊 新增数据管理页面
- 🎨 支持多平台切换

## 📄 License

本项目遵循与原项目相同的许可证条款。

---

**Made with ❤️ for MediaCrawler**
