/**
 * Comment Filter Section Component
 * 
 * 评论过滤配置组件 - 用于Web UI
 * 将此组件集成到你的爬虫配置表单中
 */

import React from 'react';

export type CommentFilterMode = 'all' | 'image_only' | 'text_match';

interface CommentFilterSectionProps {
  filterMode: CommentFilterMode;
  filterText: string;
  onFilterModeChange: (mode: CommentFilterMode) => void;
  onFilterTextChange: (text: string) => void;
  disabled?: boolean;
}

export const CommentFilterSection: React.FC<CommentFilterSectionProps> = ({
  filterMode,
  filterText,
  onFilterModeChange,
  onFilterTextChange,
  disabled = false
}) => {
  const filterModeOptions = [
    { value: 'all', label: '爬取所有评论', description: '不过滤，保存所有评论数据' },
    { value: 'image_only', label: '仅爬取带图片的评论', description: '只保存包含图片的评论' },
    { value: 'text_match', label: '仅爬取包含特定文字的评论', description: '根据关键词过滤评论内容' }
  ];

  return (
    <div className="comment-filter-section" style={{ marginTop: '20px' }}>
      <h4 style={{ 
        fontSize: '14px', 
        fontWeight: 600, 
        color: '#374151',
        marginBottom: '12px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
        </svg>
        评论过滤配置
      </h4>
      
      {/* 过滤模式选择 */}
      <div style={{ marginBottom: '12px' }}>
        <label style={{ 
          display: 'block', 
          fontSize: '13px', 
          fontWeight: 500, 
          color: '#4b5563',
          marginBottom: '6px'
        }}>
          评论过滤模式
        </label>
        <select
          value={filterMode}
          onChange={(e) => onFilterModeChange(e.target.value as CommentFilterMode)}
          disabled={disabled}
          style={{
            width: '100%',
            padding: '8px 12px',
            fontSize: '13px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            backgroundColor: disabled ? '#f3f4f6' : '#ffffff',
            color: '#374151',
            cursor: disabled ? 'not-allowed' : 'pointer',
            outline: 'none',
            transition: 'border-color 0.2s, box-shadow 0.2s'
          }}
          onFocus={(e) => {
            e.target.style.borderColor = '#3b82f6';
            e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = '#d1d5db';
            e.target.style.boxShadow = 'none';
          }}
        >
          {filterModeOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <p style={{ 
          fontSize: '12px', 
          color: '#6b7280', 
          marginTop: '4px',
          marginBottom: 0
        }}>
          {filterModeOptions.find(o => o.value === filterMode)?.description}
        </p>
      </div>

      {/* 关键词输入 - 仅在 text_match 模式显示 */}
      {filterMode === 'text_match' && (
        <div style={{ 
          animation: 'slideDown 0.2s ease-out',
          marginTop: '12px'
        }}>
          <label style={{ 
            display: 'block', 
            fontSize: '13px', 
            fontWeight: 500, 
            color: '#4b5563',
            marginBottom: '6px'
          }}>
            过滤关键词
            <span style={{ 
              fontSize: '11px', 
              color: '#9ca3af', 
              fontWeight: 'normal',
              marginLeft: '8px'
            }}>
              多个关键词用逗号分隔
            </span>
          </label>
          <input
            type="text"
            value={filterText}
            onChange={(e) => onFilterTextChange(e.target.value)}
            disabled={disabled}
            placeholder="例如: 求资料,求链接,需要代码"
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: '13px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              backgroundColor: disabled ? '#f3f4f6' : '#ffffff',
              color: '#374151',
              outline: 'none',
              transition: 'border-color 0.2s, box-shadow 0.2s'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = '#3b82f6';
              e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = '#d1d5db';
              e.target.style.boxShadow = 'none';
            }}
          />
          <p style={{ 
            fontSize: '12px', 
            color: '#6b7280', 
            marginTop: '4px',
            marginBottom: 0
          }}>
            评论内容包含任一关键词时才会被保存
          </p>
        </div>
      )}

      <style>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default CommentFilterSection;
