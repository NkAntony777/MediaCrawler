/**
 * Crawler Form Example with Comment Filter
 * 
 * 这是示例代码，展示如何将评论过滤组件集成到你的爬虫配置表单中
 * 
 * 你需要根据你的实际项目结构修改以下代码
 */

import React, { useState } from 'react';
import { CommentFilterSection, CommentFilterMode } from './CommentFilterSection';

// API 请求类型定义
interface CrawlerStartRequest {
  platform: string;
  login_type: string;
  crawler_type: string;
  keywords?: string;
  specified_ids?: string;
  creator_ids?: string;
  start_page: number;
  enable_comments: boolean;
  enable_sub_comments: boolean;
  save_option: string;
  cookies?: string;
  headless: boolean;
  // 新增过滤配置
  comment_filter_mode: CommentFilterMode;
  comment_filter_text: string;
}

export const CrawlerForm: React.FC = () => {
  // 基本配置状态
  const [platform, setPlatform] = useState('bili');
  const [crawlerType, setCrawlerType] = useState('search');
  const [keywords, setKeywords] = useState('');
  const [enableComments, setEnableComments] = useState(true);
  const [enableSubComments, setEnableSubComments] = useState(false);
  const [headless, setHeadless] = useState(false);
  
  // 评论过滤配置状态（新增）
  const [commentFilterMode, setCommentFilterMode] = useState<CommentFilterMode>('all');
  const [commentFilterText, setCommentFilterText] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const requestData: CrawlerStartRequest = {
        platform,
        login_type: 'qrcode',
        crawler_type: crawlerType,
        start_page: 1,
        enable_comments: enableComments,
        enable_sub_comments: enableSubComments,
        save_option: 'json',
        headless,
        // 添加过滤配置
        comment_filter_mode: commentFilterMode,
        comment_filter_text: commentFilterText,
      };

      // 根据爬取类型添加不同参数
      if (crawlerType === 'search') {
        requestData.keywords = keywords;
      }

      console.log('提交的配置:', requestData);

      // 调用API
      const response = await fetch('/api/crawler/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      alert('爬虫启动成功！');
    } catch (error) {
      console.error('启动失败:', error);
      alert('启动失败: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
      <h2 style={{ marginBottom: '24px', color: '#1f2937' }}>爬虫配置</h2>
      
      {/* 平台选择 */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'block', marginBottom: '4px', fontWeight: 500 }}>平台</label>
        <select 
          value={platform} 
          onChange={(e) => setPlatform(e.target.value)}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
        >
          <option value="bili">Bilibili</option>
          <option value="xhs">小红书</option>
          <option value="dy">抖音</option>
          <option value="ks">快手</option>
          <option value="wb">微博</option>
        </select>
      </div>

      {/* 爬取类型 */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'block', marginBottom: '4px', fontWeight: 500 }}>爬取类型</label>
        <select 
          value={crawlerType} 
          onChange={(e) => setCrawlerType(e.target.value)}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
        >
          <option value="search">关键词搜索</option>
          <option value="detail">指定视频详情</option>
          <option value="creator">创作者主页</option>
        </select>
      </div>

      {/* 关键词（仅在搜索模式显示） */}
      {crawlerType === 'search' && (
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '4px', fontWeight: 500 }}>关键词</label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="输入关键词，多个用逗号分隔"
            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
          />
        </div>
      )}

      {/* 评论开关 */}
      <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={enableComments}
            onChange={(e) => setEnableComments(e.target.checked)}
          />
          爬取评论
        </label>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={enableSubComments}
            onChange={(e) => setEnableSubComments(e.target.checked)}
          />
          爬取二级评论
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={headless}
            onChange={(e) => setHeadless(e.target.checked)}
          />
          无头模式
        </label>
      </div>

      {/* 评论过滤配置（新增）- 仅在启用评论时显示 */}
      {enableComments && (
        <CommentFilterSection
          filterMode={commentFilterMode}
          filterText={commentFilterText}
          onFilterModeChange={setCommentFilterMode}
          onFilterTextChange={setCommentFilterText}
          disabled={isLoading}
        />
      )}

      {/* 提交按钮 */}
      <button
        type="submit"
        disabled={isLoading}
        style={{
          width: '100%',
          padding: '12px',
          marginTop: '24px',
          backgroundColor: isLoading ? '#9ca3af' : '#3b82f6',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          fontSize: '14px',
          fontWeight: 600,
          cursor: isLoading ? 'not-allowed' : 'pointer',
          transition: 'background-color 0.2s'
        }}
        onMouseEnter={(e) => {
          if (!isLoading) {
            e.currentTarget.style.backgroundColor = '#2563eb';
          }
        }}
        onMouseLeave={(e) => {
          if (!isLoading) {
            e.currentTarget.style.backgroundColor = '#3b82f6';
          }
        }}
      >
        {isLoading ? '启动中...' : '启动爬虫'}
      </button>

      {/* 配置预览 */}
      <div style={{ 
        marginTop: '24px', 
        padding: '16px', 
        backgroundColor: '#f3f4f6', 
        borderRadius: '6px',
        fontSize: '12px',
        fontFamily: 'monospace'
      }}>
        <strong>配置预览:</strong>
        <pre style={{ margin: '8px 0 0 0', overflow: 'auto' }}>
          {JSON.stringify({
            platform,
            crawler_type: crawlerType,
            enable_comments: enableComments,
            comment_filter_mode: commentFilterMode,
            comment_filter_text: commentFilterText,
          }, null, 2)}
        </pre>
      </div>
    </form>
  );
};

export default CrawlerForm;
