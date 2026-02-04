# API调用和机制检查报告

## 📊 检查结果汇总

### 1. 前端API调用检查

| 页面 | API调用 | 状态 | 说明 |
|------|---------|------|------|
| CrawlerPage.tsx | `/api/crawler/start` | ✅ 真实 | 启动爬虫 |
| CrawlerPage.tsx | `/api/crawler/status` | ✅ 真实 | 获取状态 |
| CrawlerPage.tsx | `/api/crawler/stop` | ✅ 真实 | 停止爬虫 |
| LogsPage.tsx | `/api/crawler/logs` | ✅ 真实 | 获取日志 |
| DataPage.tsx | `/api/data/files` | ✅ 真实 | 获取文件列表 |
| DataPage.tsx | `/api/data/download` | ✅ 真实 | 下载文件 |
| SettingsPage.tsx | 无API调用 | ⚠️ 本地状态 | 仅前端展示 |

**问题发现**: SettingsPage页面没有调用后端API，配置只保存在前端状态。

---

### 2. 过滤机制检查

#### 过滤函数实现 (`store/bilibili/__init__.py`)
```python
def _should_save_comment(content: Dict) -> bool:
    filter_mode = getattr(config, 'COMMENT_FILTER_MODE', 'all')
    filter_text = getattr(config, 'COMMENT_FILTER_TEXT', '')
    
    if filter_mode == 'all':
        return True
    
    if filter_mode == 'image_only':
        pictures = content.get("pictures", []) if content else []
        return len(pictures) > 0
    
    if filter_mode == 'text_match':
        message = content.get("message", "") if content else ""
        keywords = [k.strip() for k in filter_text.split(",") if k.strip()]
        return any(keyword in message for keyword in keywords)
```

**状态**: ✅ 实现正确

#### 过滤流程
1. API接收参数 → ✅ 正确
2. 传递给命令行 → ✅ 正确 (`crawler_manager.py`)
3. 解析到config → ✅ 正确 (`cmd_arg/arg.py`)
4. 过滤函数调用 → ✅ 正确

**状态**: ✅ 流程完整

---

### 3. 保存机制检查

#### 数据库存储 (`store/bilibili/_store_impl.py`)
- 使用动态赋值 `BilibiliVideoComment(**comment_item)`
- 自动包含 `pictures` 字段

**状态**: ✅ 实现正确

#### JSON存储 (`tools/async_file_writer.py`)
- 直接写入整个item对象
- `json.dumps(existing_data, ensure_ascii=False, indent=4)`

**状态**: ✅ 实现正确

#### CSV存储 (`tools/async_file_writer.py`)
- 使用 `csv.DictWriter(f, fieldnames=item.keys())`
- 动态表头，自动包含所有字段

**状态**: ✅ 实现正确

#### 数据库模型 (`database/models.py`)
```python
class BilibiliVideoComment(Base):
    # ... 其他字段
    pictures = Column(Text, default='')  # 评论图片URL列表
```

**状态**: ✅ 字段已添加

---

### 4. 发现的问题

#### 问题1: SettingsPage 设置不保存
**位置**: `webui_new/src/pages/SettingsPage.tsx`
**问题**: 所有设置都只是React本地状态，没有调用后端API保存
**影响**: 刷新页面后设置丢失

#### 问题2: API返回格式不一致
**位置**: `api/routers/data.py`
**问题**: `/api/data/files` 返回 `{files: [...]}`，但前端期望的是数组
**影响**: 需要确保前端正确处理返回格式

#### 问题3: WebSocket 未实现
**位置**: `webui_new/src/api/crawler.ts`
**问题**: 定义了 `createWebSocketConnection` 但页面中没有使用
**影响**: 日志页面使用轮询而不是WebSocket实时推送

---

### 5. 已验证正确的功能

| 功能 | 状态 |
|------|------|
| 评论图片提取 | ✅ |
| 评论过滤 (all) | ✅ |
| 评论过滤 (image_only) | ✅ |
| 评论过滤 (text_match) | ✅ |
| JSON文件保存 | ✅ |
| CSV文件保存 | ✅ |
| 数据库保存 | ✅ |
| 数据文件列表API | ✅ |
| 日志获取API | ✅ |
| 爬虫状态API | ✅ |

---

## 🔧 修复建议

### 1. 立即修复 - SettingsPage
添加API端点来保存/读取设置

### 2. 可选优化 - WebSocket日志
实现WebSocket实时推送日志

### 3. 可选优化 - 统一API响应格式
确保所有API返回统一格式
