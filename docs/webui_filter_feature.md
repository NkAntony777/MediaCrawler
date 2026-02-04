# Web UI 评论过滤功能修改指南

## 概述

本指南说明如何为 MediaCrawler 的 Web UI 添加评论过滤功能。

## 后端修改（已完成）

后端API已添加以下配置支持：

### 1. API Schema (`api/schemas/crawler.py`)
- 添加了 `CommentFilterMode` 枚举：
  - `all` - 爬取所有评论
  - `image_only` - 只爬取带图片的评论
  - `text_match` - 只爬取包含特定文字的评论

### 2. 配置参数 (`CrawlerStartRequest`)
```python
comment_filter_mode: CommentFilterMode = CommentFilterMode.ALL
comment_filter_text: str = ""  # 当 mode 为 text_match 时使用
```

### 3. B站爬取逻辑 (`store/bilibili/__init__.py`)
已实现 `_should_save_comment()` 函数进行评论过滤。

---

## 前端修改

前端代码位于 `api/webui/` 目录，但当前是编译后的代码。你需要：

### 方案一：修改源码重新编译（推荐）

如果你有前端源码，修改以下文件：

#### 1. 在爬虫配置表单中添加过滤选项

找到配置表单组件（通常在 `src/components/` 或类似位置），添加以下代码：

```tsx
// 在表单状态中添加
const [commentFilterMode, setCommentFilterMode] = useState<'all' | 'image_only' | 'text_match'>('all');
const [commentFilterText, setCommentFilterText] = useState('');

// 在表单中添加UI
<div className="form-group">
  <label>评论过滤模式</label>
  <select 
    value={commentFilterMode} 
    onChange={(e) => setCommentFilterMode(e.target.value)}
  >
    <option value="all">爬取所有评论</option>
    <option value="image_only">仅爬取带图片的评论</option>
    <option value="text_match">仅爬取包含特定文字的评论</option>
  </select>
</div>

{commentFilterMode === 'text_match' && (
  <div className="form-group">
    <label>过滤关键词</label>
    <input 
      type="text"
      value={commentFilterText}
      onChange={(e) => setCommentFilterText(e.target.value)}
      placeholder="输入关键词，多个用逗号分隔"
    />
  </div>
)}
```

#### 2. 修改提交函数

```tsx
const handleSubmit = () => {
  const requestData = {
    platform,
    crawler_type,
    keywords,
    enable_comments,
    // ... 其他参数
    comment_filter_mode: commentFilterMode,  // 新增
    comment_filter_text: commentFilterText,  // 新增
  };
  
  // 发送到 /api/crawler/start
  fetch('/api/crawler/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestData)
  });
};
```

---

### 方案二：直接修改编译后的JS（临时方案）

由于当前前端是编译后的代码，我已提供完整的 React 源码文件。请查看：
- `webui_src/CrawlerConfig.tsx` - 配置组件
- `webui_src/api.ts` - API调用

重新编译步骤：
```bash
# 进入前端源码目录
cd webui_src

# 安装依赖
npm install

# 构建
npm run build

# 将构建产物复制到 api/webui/
cp -r dist/* ../api/webui/
```

---

## 使用方法

### 通过 Web UI

1. 打开 Web UI (`http://localhost:8000`)
2. 选择平台为 Bilibili
3. 在"评论配置"区域会看到新的过滤选项：
   - **评论过滤模式**：选择 all / image_only / text_match
   - **过滤关键词**（当选择 text_match 时显示）
4. 点击开始爬取

### 通过命令行

```bash
# 爬取所有评论（默认）
uv run python main.py --platform bili --type search --keywords "编程"

# 只爬取带图片的评论
uv run python main.py --platform bili --type search --keywords "编程" --comment_filter_mode image_only

# 只爬取包含特定文字的评论
uv run python main.py --platform bili --type search --keywords "编程" --comment_filter_mode text_match --comment_filter_text "求资料,求链接"
```

### 通过配置文件

修改 `config/bilibili_config.py`：

```python
# 评论过滤模式: all(全部), image_only(仅图片评论), text_match(匹配特定文字)
COMMENT_FILTER_MODE = "image_only"
# 当COMMENT_FILTER_MODE为text_match时，需要匹配的文字（多个关键词用逗号分隔）
COMMENT_FILTER_TEXT = ""
```

---

## 数据存储格式

过滤后的评论数据会包含 `pictures` 字段：

```json
{
  "comment_id": "123456",
  "content": "求资料",
  "pictures": "https://i0.hdslb.com/xxx.jpg,https://i0.hdslb.com/yyy.jpg",
  // ... 其他字段
}
```

`pictures` 字段是以逗号分隔的图片URL列表。如果是纯文字评论且过滤模式为 `all`，该字段为空字符串。

---

## 注意事项

1. **过滤只影响存储**：过滤是在评论获取后、存储前进行的，不会影响API请求次数
2. **日志记录**：过滤掉的评论数量会记录在日志中
3. **子评论**：子评论同样适用过滤规则
4. **性能**：大量数据过滤可能会略微增加处理时间

---

## 测试验证

启动服务后，可以通过以下方式测试：

```bash
# 测试API
curl -X POST http://localhost:8000/api/crawler/start \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "bili",
    "crawler_type": "search",
    "keywords": "编程",
    "comment_filter_mode": "image_only"
  }'
```
