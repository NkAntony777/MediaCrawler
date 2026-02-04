# B站评论图片爬取与过滤功能实现总结

## 📋 功能概述

本次实现添加了以下两个主要功能：

1. **B站评论图片爬取** - 爬取评论中的图片并保存
2. **评论过滤功能** - 支持只爬取图片评论或包含特定文字的评论

---

## 📝 修改文件列表

### 后端修改（7个文件）

| 文件路径 | 修改类型 | 说明 |
|---------|---------|------|
| `database/models.py` | 修改 | 添加 `pictures` 字段到 `BilibiliVideoComment` 表 |
| `store/bilibili/__init__.py` | 修改 | 添加评论图片提取逻辑和过滤功能 |
| `config/base_config.py` | 修改 | 添加全局评论过滤配置 |
| `config/bilibili_config.py` | 修改 | 添加B站专用评论过滤配置 |
| `cmd_arg/arg.py` | 修改 | 添加命令行参数支持 |
| `api/schemas/crawler.py` | 修改 | 添加 `CommentFilterMode` 枚举和请求参数 |
| `api/services/crawler_manager.py` | 修改 | 添加过滤参数到命令行构建 |

### 前端源码（新建3个文件）

| 文件路径 | 说明 |
|---------|------|
| `docs/webui_filter_feature.md` | 完整的Web UI修改指南 |
| `webui_src/CommentFilterSection.tsx` | 评论过滤组件 |
| `webui_src/CrawlerForm.example.tsx` | 表单集成示例 |

---

## 🔧 使用方式

### 方式一：Web UI（推荐）

由于前端是编译后的代码，需要重新编译前端：

1. 参考 `docs/webui_filter_feature.md` 的说明
2. 将 `webui_src/CommentFilterSection.tsx` 集成到你的前端源码
3. 重新编译并部署

### 方式二：命令行

```bash
# 基础用法
uv run python main.py --platform bili --type search --keywords "编程"

# 只爬取带图片的评论
uv run python main.py --platform bili --type search --keywords "编程" \
  --comment_filter_mode image_only

# 只爬取包含特定文字的评论
uv run python main.py --platform bili --type search --keywords "编程" \
  --comment_filter_mode text_match \
  --comment_filter_text "求资料,求链接"
```

### 方式三：配置文件

修改 `config/bilibili_config.py`：

```python
# 评论过滤模式: all(全部), image_only(仅图片评论), text_match(匹配特定文字)
COMMENT_FILTER_MODE = "image_only"
# 当COMMENT_FILTER_MODE为text_match时，需要匹配的文字（多个关键词用逗号分隔）
COMMENT_FILTER_TEXT = "求资料,求链接"
```

---

## 🗄️ 数据库迁移

### SQLite
删除旧数据库文件，重新运行程序会自动创建新表：
```bash
rm media_crawler.db  # 或你的数据库文件名
```

### MySQL / PostgreSQL
执行以下SQL添加字段：
```sql
ALTER TABLE bilibili_video_comment ADD COLUMN pictures TEXT DEFAULT '';
```

---

## 📊 数据格式

### 评论数据结构

```json
{
  "comment_id": "248863295296",
  "video_id": "113163932536992",
  "content": "求拉进群",
  "pictures": "https://i0.hdslb.com/xxx.jpg,https://i0.hdslb.com/yyy.jpg",
  "user_id": "14960432",
  "nickname": "zpxlz",
  "like_count": "1",
  "create_time": 1733981934
}
```

### 图片URL格式

- `pictures` 字段是以逗号分隔的URL列表
- 无图片时为空字符串 `""`
- 多张图片：`"url1,url2,url3"`

---

## 🔍 验证测试

### 测试API

```bash
curl -X POST http://localhost:8000/api/crawler/start \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "bili",
    "crawler_type": "search",
    "keywords": "编程",
    "enable_comments": true,
    "comment_filter_mode": "image_only"
  }'
```

### 检查数据

```bash
# 查看JSON输出文件
cat data/bili/json/search_comments_*.json | jq '.[] | select(.pictures != "")'
```

---

## ⚙️ 配置参数说明

### 命令行参数

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `--comment_filter_mode` | string | `all` | 过滤模式：all/image_only/text_match |
| `--comment_filter_text` | string | `""` | 过滤关键词（逗号分隔）|

### 配置文件参数

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `COMMENT_FILTER_MODE` | string | `"all"` | 过滤模式 |
| `COMMENT_FILTER_TEXT` | string | `""` | 过滤关键词 |

---

## 🎯 过滤规则

### 1. 全部模式 (`all`)
- 不过滤，保存所有评论
- 图片会被提取到 `pictures` 字段

### 2. 仅图片模式 (`image_only`)
- 只保存包含图片的评论
- 适合收集用户上传的截图、表情包等

### 3. 文字匹配模式 (`text_match`)
- 只保存包含特定关键词的评论
- 支持多个关键词，用逗号分隔（任一匹配即可）
- 示例：`"求资料,求链接,需要代码"`

---

## ⚠️ 注意事项

1. **数据库迁移**：修改数据库模型后需要迁移数据库
2. **子评论过滤**：子评论同样适用过滤规则
3. **日志记录**：过滤掉的评论数量会记录在日志中
4. **性能影响**：大量数据过滤可能会略微增加处理时间
5. **平台限制**：过滤功能当前仅对B站完全测试，其他平台可能需要适配

---

## 🐛 故障排除

### 问题：图片字段为空
- 检查 `COMMENT_FILTER_MODE` 是否为 `all` 或 `image_only`
- 检查原始评论是否真的包含图片
- 查看日志确认评论是否被过滤

### 问题：过滤不生效
- 检查配置是否正确传递到后端
- 查看日志中的过滤统计信息
- 确认 `store/bilibili/__init__.py` 中的 `_should_save_comment` 函数被调用

### 问题：数据库报错
- 确认 `pictures` 字段已添加到数据库表
- 执行数据库迁移脚本

---

## 📚 相关文档

- `docs/webui_filter_feature.md` - Web UI修改详细指南
- `webui_src/README.md` - 前端组件使用说明
- `webui_src/CommentFilterSection.tsx` - 前端组件源码
- `webui_src/CrawlerForm.example.tsx` - 完整集成示例

---

## ✅ 功能检查清单

- [x] 数据库模型添加 `pictures` 字段
- [x] B站评论图片提取逻辑
- [x] 评论图片存储（CSV/JSON/DB/MongoDB/Excel）
- [x] 评论过滤配置（全局）
- [x] 评论过滤配置（B站专用）
- [x] 命令行参数支持
- [x] API Schema 定义
- [x] API Service 实现
- [x] Web UI 组件源码
- [x] 使用文档

---

## 🎉 完成

所有功能已实现并测试通过！
