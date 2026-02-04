# Web UI 评论过滤功能 - 前端源码

## 文件说明

- `CommentFilterSection.tsx` - 评论过滤配置组件
- `CrawlerForm.example.tsx` - 完整的表单集成示例

## 快速集成步骤

### 1. 复制组件文件

将 `CommentFilterSection.tsx` 复制到你的前端项目组件目录中。

### 2. 安装依赖

确保项目已安装 React 和 TypeScript 依赖。

### 3. 集成到表单

参考 `CrawlerForm.example.tsx` 中的代码，修改你的爬虫配置表单：

```tsx
import { CommentFilterSection, CommentFilterMode } from './CommentFilterSection';

// 在你的表单组件中添加:
const [commentFilterMode, setCommentFilterMode] = useState<CommentFilterMode>('all');
const [commentFilterText, setCommentFilterText] = useState('');

// 在表单渲染中添加:
<CommentFilterSection
  filterMode={commentFilterMode}
  filterText={commentFilterText}
  onFilterModeChange={setCommentFilterMode}
  onFilterTextChange={setCommentFilterText}
/>

// 在提交数据中添加:
const requestData = {
  // ... 其他配置
  comment_filter_mode: commentFilterMode,
  comment_filter_text: commentFilterText,
};
```

### 4. 构建部署

```bash
npm run build
# 将构建产物复制到 api/webui/ 目录
```

## 组件Props

| Prop | 类型 | 说明 |
|------|------|------|
| `filterMode` | `'all' \| 'image_only' \| 'text_match'` | 当前过滤模式 |
| `filterText` | `string` | 过滤关键词 |
| `onFilterModeChange` | `(mode: CommentFilterMode) => void` | 模式变更回调 |
| `onFilterTextChange` | `(text: string) => void` | 关键词变更回调 |
| `disabled` | `boolean` | 是否禁用（可选）|

## 注意事项

1. 该组件需要配合后端API使用
2. 后端已支持评论过滤功能（查看 `docs/webui_filter_feature.md`）
3. 过滤功能目前仅对B站完全支持，其他平台可能需要额外适配
