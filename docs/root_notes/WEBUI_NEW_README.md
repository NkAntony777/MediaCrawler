# MediaCrawler Pro - 全新Web UI

## 🎉 已完成的功能

### 1. 后端功能增强（已完成）

- ✅ B站评论图片爬取支持
- ✅ 评论过滤功能（all/image_only/text_match）
- ✅ API接口扩展
- ✅ 命令行参数支持

### 2. 全新Web UI（已完成）

- ✅ 现代化React界面
- ✅ 多平台支持（Bilibili优先）
- ✅ 实时日志查看
- ✅ 数据文件管理
- ✅ 配置管理界面
- ✅ 评论过滤配置（B站专享）

---

## 📂 文件结构

```
MediaCrawler-main/
├── api/                          # 后端API（已修改）
│   ├── schemas/crawler.py        # 添加过滤模式枚举
│   └── services/crawler_manager.py
├── config/                       # 配置文件（已修改）
│   ├── base_config.py
│   └── bilibili_config.py
├── store/bilibili/               # B站存储逻辑（已修改）
│   └── __init__.py               # 添加过滤函数
├── cmd_arg/arg.py                # 命令行参数（已修改）
├── database/models.py            # 数据库模型（已修改）
├── webui_new/                    # 全新的Web UI ⭐
│   ├── src/
│   │   ├── pages/
│   │   │   ├── CrawlerPage.tsx   # 爬虫配置页面
│   │   │   ├── LogsPage.tsx      # 日志查看页面
│   │   │   ├── DataPage.tsx      # 数据管理页面
│   │   │   └── SettingsPage.tsx  # 设置页面
│   │   ├── api/crawler.ts        # API接口
│   │   ├── styles/               # 样式文件
│   │   └── main.tsx              # 入口文件
│   ├── start_webui.bat           # Windows启动脚本
│   ├── start_webui.py            # Python启动脚本
│   ├── package.json              # 项目配置
│   └── README.md                 # 使用说明
├── scripts/launch_webui.py       # 统一启动器（一键启动前后端）
└── docs/
    ├── IMPLEMENTATION_SUMMARY.md # 实现总结
    └── webui_filter_feature.md   # 过滤功能文档
```

---

## 🚀 快速启动

### 方式一：一键启动（推荐）

在 MediaCrawler 主目录运行：

```bash
python scripts/launch_webui.py
```

这将同时启动：
- 后端API服务 (http://localhost:8000)
- 前端Web UI (http://localhost:3000)

### 方式二：分别启动

**1. 启动后端API:**
```bash
uv run python api/main.py
```

**2. 启动前端Web UI:**

Windows:
```bash
cd webui_new
start_webui.bat
```

Mac/Linux:
```bash
cd webui_new
python3 start_webui.py
```

---

## 💡 使用B站评论图片爬取

### 步骤1: 配置过滤

1. 打开 http://localhost:3000
2. 选择平台：**Bilibili**
3. 爬取类型：**关键词搜索**
4. 输入关键词
5. 勾选：**爬取评论数据**
6. 在"评论过滤配置"中选择：
   - **过滤模式**: "仅爬取带图片的评论"

### 步骤2: 启动爬虫

点击"启动爬虫"按钮

### 步骤3: 查看结果

爬取的数据将包含 `pictures` 字段：
```json
{
  "comment_id": "123456",
  "content": "求资料",
  "pictures": "https://i0.hdslb.com/xxx.jpg,https://i0.hdslb.com/yyy.jpg"
}
```

---

## 🛠️ 首次使用准备

### 1. 安装Node.js

访问 https://nodejs.org/ 下载安装 LTS 版本

### 2. 安装前端依赖

```bash
cd webui_new
npm install
```

### 3. 数据库迁移（如果使用数据库）

```bash
# SQLite: 删除旧数据库，会自动创建新的
rm media_crawler.db

# MySQL/PostgreSQL: 添加pictures字段
ALTER TABLE bilibili_video_comment ADD COLUMN pictures TEXT DEFAULT '';
```

---

## 📝 Web UI功能说明

### 爬虫配置页面
- 平台选择（支持7个平台）
- 爬取类型（搜索/详情/创作者）
- 登录方式（二维码/手机号/Cookie）
- 数据保存格式
- 评论过滤配置（B站专享）

### 日志查看页面
- 实时日志显示
- 按级别筛选（错误/警告/成功/信息）
- 自动滚动开关
- 日志导出功能

### 数据管理页面
- 查看数据文件列表
- 按平台筛选
- 下载/删除文件
- 存储统计

### 设置页面
- 主题切换（浅色/深色）
- 通知设置
- 数据库配置
- 网络代理设置
- 安全配置

---

## 🔧 开发模式

```bash
cd webui_new
npm run dev
```

开发服务器将运行在 http://localhost:3000，并自动连接后端API。

---

## 📦 构建部署

```bash
cd webui_new
npm run build
```

构建后的文件将输出到 `api/webui_new` 目录，可以通过后端服务直接访问。

---

## ⚠️ 注意事项

1. **必须先安装Node.js** - 否则无法运行Web UI
2. **必须先启动后端API** - Web UI依赖后端服务
3. **首次运行需要安装依赖** - 耗时约1-3分钟
4. **数据库需要迁移** - 添加pictures字段

---

## 🆘 故障排除

### 问题：启动脚本提示找不到Node.js
**解决:** 安装 Node.js https://nodejs.org/

### 问题：npm install很慢
**解决:** 使用国内镜像
```bash
npm config set registry https://registry.npmmirror.com
```

### 问题：无法连接到后端
**解决:** 确保后端API已启动在端口8000

### 问题：图片字段为空
**解决:** 
1. 检查过滤模式是否为 image_only
2. 检查数据库是否有pictures字段
3. 查看日志确认过滤统计

---

## 📚 相关文档

- [webui_new/README.md](webui_new/README.md) - Web UI完整文档
- [webui_new/QUICKSTART.md](webui_new/QUICKSTART.md) - 快速启动指南
- [docs/IMPLEMENTATION_SUMMARY.md](docs/IMPLEMENTATION_SUMMARY.md) - 功能实现文档
- [docs/webui_filter_feature.md](docs/webui_filter_feature.md) - 过滤功能文档

---

## 🎯 后续可扩展功能

- [ ] 任务队列管理
- [ ] 数据可视化分析
- [ ] 定时任务配置
- [ ] 多用户支持
- [ ] 数据导出更多格式

---

**MediaCrawler Pro - 让爬虫更简单！**
