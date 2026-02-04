// 爬虫API接口

const API_BASE = '/api';

// 平台枚举
export type Platform = 'xhs' | 'dy' | 'ks' | 'bili' | 'wb' | 'tieba' | 'zhihu';

// 登录类型
export type LoginType = 'qrcode' | 'phone' | 'cookie';

// 爬取类型
export type CrawlerType = 'search' | 'detail' | 'creator';

// 数据保存选项
export type SaveOption = 'csv' | 'db' | 'json' | 'sqlite' | 'mongodb' | 'excel' | 'postgres';

// 评论过滤模式
export type CommentFilterMode = 'all' | 'image_only' | 'text_match';

// 去重模式
export type DedupMode = 'none' | 'strict' | 'incremental';

// 爬虫启动请求
export interface CrawlerStartRequest {
  platform: Platform;
  login_type: LoginType;
  crawler_type: CrawlerType;
  keywords?: string;
  specified_ids?: string;
  creator_ids?: string;
  start_page: number;
  max_notes_count: number;
  enable_comments: boolean;
  enable_sub_comments: boolean;
  max_comments_count_singlenotes: number;
  save_option: SaveOption;
  cookies?: string;
  headless: boolean;
  comment_filter_mode: CommentFilterMode;
  comment_filter_text: string;
  dedup_mode: DedupMode;
  force_update: boolean;
}

// 爬虫状态响应
export interface CrawlerStatusResponse {
  status: 'idle' | 'running' | 'stopping' | 'paused' | 'error';
  platform: string | null;
  crawler_type: string | null;
  started_at: string | null;
  error_message: string | null;
}

// 日志条目
export interface LogEntry {
  id: number;
  timestamp: string;
  level: 'info' | 'warning' | 'error' | 'success' | 'debug';
  message: string;
}

export interface LogHistoryResponse {
  logs: LogEntry[];
  total: number;
  file: string;
}

// 数据文件信息
export interface DataFileInfo {
  name: string;
  path: string;
  size: number;
  modified_at: string;
  record_count?: number;
}

// 当前配置响应
export interface CurrentConfig {
  platform: string;
  save_data_option: string;
  enable_comments: boolean;
  enable_sub_comments: boolean;
  comment_filter_mode: string;
  comment_filter_text: string;
  headless: boolean;
  login_type: string;
  crawler_type: string;
  max_notes_count?: number;
  max_comments_count_singlenotes?: number;
}

// 配置更新请求
export interface ConfigUpdateRequest {
  save_data_option?: string;
  enable_comments?: boolean;
  enable_sub_comments?: boolean;
  comment_filter_mode?: string;
  comment_filter_text?: string;
  headless?: boolean;
}

// 平台配置
export interface PlatformConfig {
  id: Platform;
  name: string;
  icon: string;
  description: string;
  supportedModes: CrawlerType[];
}

// 平台配置列表
export const PLATFORMS: PlatformConfig[] = [
  {
    id: 'bili',
    name: 'Bilibili',
    icon: '📺',
    description: '哔哩哔哩视频平台',
    supportedModes: ['search', 'detail', 'creator']
  },
  {
    id: 'xhs',
    name: '小红书',
    icon: '📕',
    description: '小红书笔记平台',
    supportedModes: ['search', 'detail', 'creator']
  },
  {
    id: 'dy',
    name: '抖音',
    icon: '🎵',
    description: '抖音短视频平台',
    supportedModes: ['search', 'detail', 'creator']
  },
  {
    id: 'ks',
    name: '快手',
    icon: '🎬',
    description: '快手短视频平台',
    supportedModes: ['search', 'detail', 'creator']
  },
  {
    id: 'wb',
    name: '微博',
    icon: '🌐',
    description: '新浪微博平台',
    supportedModes: ['search', 'detail', 'creator']
  },
  {
    id: 'tieba',
    name: '贴吧',
    icon: '💬',
    description: '百度贴吧',
    supportedModes: ['search', 'detail']
  },
  {
    id: 'zhihu',
    name: '知乎',
    icon: '❓',
    description: '知乎问答平台',
    supportedModes: ['search', 'detail', 'creator']
  }
];

// 检查API是否可用
export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    return response.ok;
  } catch {
    return false;
  }
}

// API函数
export const crawlerApi = {
  // 检查API状态
  checkHealth: checkApiHealth,

  // 启动爬虫
  start: async (request: CrawlerStartRequest): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/crawler/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });
    
    if (!response.ok) {
      let errorMsg = '启动失败';
      try {
        const error = await response.json();
        errorMsg = error.detail || error.message || '启动失败';
      } catch {
        errorMsg = `服务器错误 (${response.status})`;
      }
      throw new Error(errorMsg);
    }
    
    return response.json();
  },

  // 停止爬虫
  stop: async (): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/crawler/stop`, {
      method: 'POST'
    });
    
    if (!response.ok) {
      let errorMsg = '停止失败';
      try {
        const error = await response.json();
        errorMsg = error.detail || error.message || '停止失败';
      } catch {
        errorMsg = `服务器错误 (${response.status})`;
      }
      throw new Error(errorMsg);
    }
    
    return response.json();
  },

  // 获取状态
  getStatus: async (): Promise<CrawlerStatusResponse> => {
    const response = await fetch(`${API_BASE}/crawler/status`);
    if (!response.ok) {
      throw new Error('获取状态失败');
    }
    return response.json();
  },

  // 获取日志
  getLogs: async (limit: number = 100): Promise<{ logs: LogEntry[] }> => {
    const response = await fetch(`${API_BASE}/crawler/logs?limit=${limit}`);
    if (!response.ok) throw new Error('获取日志失败');
    return response.json();
  },

  // 暂停爬虫
  pause: async (): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/crawler/pause`, {
      method: 'POST'
    });
    if (!response.ok) {
      let errorMsg = '暂停失败';
      try {
        const error = await response.json();
        errorMsg = error.detail || error.message || '暂停失败';
      } catch {
        errorMsg = `服务器错误 (${response.status})`;
      }
      throw new Error(errorMsg);
    }
    return response.json();
  },

  // 继续爬虫
  resume: async (): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/crawler/resume`, {
      method: 'POST'
    });
    if (!response.ok) {
      let errorMsg = '恢复失败';
      try {
        const error = await response.json();
        errorMsg = error.detail || error.message || '恢复失败';
      } catch {
        errorMsg = `服务器错误 (${response.status})`;
      }
      throw new Error(errorMsg);
    }
    return response.json();
  },

  // 清空日志
  // 鑾峰彇鎸佷箙鍖栨棩蹇?
  getLogHistory: async (date?: string, limit: number = 1000, offset: number = 0): Promise<LogHistoryResponse> => {
    const params = new URLSearchParams();
    if (date) params.append('date', date);
    params.append('limit', String(limit));
    params.append('offset', String(offset));
    const response = await fetch(`${API_BASE}/crawler/logs/history?${params.toString()}`);
    if (!response.ok) throw new Error('鑾峰彇鏃ュ織澶辫触');
    return response.json();
  },

  clearLogs: async (): Promise<{ status: string }> => {
    const response = await fetch(`${API_BASE}/crawler/logs/clear`, {
      method: 'POST'
    });
    if (!response.ok) throw new Error('清空日志失败');
    return response.json();
  },

  // 获取数据文件列表
  getDataFiles: async (): Promise<DataFileInfo[]> => {
    const response = await fetch(`${API_BASE}/data/files`);
    if (!response.ok) throw new Error('获取数据文件失败');
    return response.json();
  },

  // 下载数据文件
  downloadFile: (path: string): string => {
    return `${API_BASE}/data/download?path=${encodeURIComponent(path)}`;
  },

  // 获取当前配置
  getCurrentConfig: async (): Promise<CurrentConfig> => {
    const response = await fetch(`${API_BASE}/config/current`);
    if (!response.ok) throw new Error('获取配置失败');
    return response.json();
  },

  // 更新配置
  updateConfig: async (request: ConfigUpdateRequest): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/config/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });
    if (!response.ok) throw new Error('更新配置失败');
    return response.json();
  },

  // 获取支持的平台
  getPlatforms: async (): Promise<{ platforms: { id: string; name: string; icon: string }[] }> => {
    const response = await fetch(`${API_BASE}/config/platforms`);
    if (!response.ok) throw new Error('获取平台列表失败');
    return response.json();
  },

  // 获取保存选项
  getSaveOptions: async (): Promise<{ options: { value: string; label: string; description: string }[] }> => {
    const response = await fetch(`${API_BASE}/config/save-options`);
    if (!response.ok) throw new Error('获取保存选项失败');
    return response.json();
  },

  // 获取过滤模式
  getFilterModes: async (): Promise<{ modes: { value: string; label: string; description: string }[] }> => {
    const response = await fetch(`${API_BASE}/config/filter-modes`);
    if (!response.ok) throw new Error('获取过滤模式失败');
    return response.json();
  },

  // 预览文件内容（支持分页、搜索、排序）
  previewFile: async (
    filePath: string, 
    limit: number = 50, 
    offset: number = 0,
    search?: string,
    sortBy?: string,
    sortOrder: 'asc' | 'desc' = 'asc'
  ): Promise<{ 
    data: any[]; 
    total: number; 
    columns?: string[];
    offset: number;
    limit: number;
    has_more: boolean;
  }> => {
    const params = new URLSearchParams({
      preview: 'true',
      limit: limit.toString(),
      offset: offset.toString(),
      sort_order: sortOrder
    });
    if (search) params.append('search', search);
    if (sortBy) params.append('sort_by', sortBy);
    
    const response = await fetch(`${API_BASE}/data/files/${encodeURIComponent(filePath)}?${params}`);
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || '预览文件失败');
    }
    return response.json();
  },

  // 删除文件
  deleteFile: async (filePath: string): Promise<{ status: string; message: string }> => {
    const response = await fetch(`${API_BASE}/data/files/${encodeURIComponent(filePath)}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || '删除文件失败');
    }
    return response.json();
  },

  // 检查关键词是否重复
  checkDuplicate: async (platform: string, keyword: string, dedupMode: string = 'strict', forceUpdate: boolean = false): Promise<{
    keyword: string;
    platform: string;
    should_skip: boolean;
    history: {
      last_search: string;
      total_count: number;
      search_count: number;
    } | null;
    dedup_stats: {
      platform: string;
      dedup_mode: string;
      item_types: Record<string, number>;
      keywords_count?: number;
    };
    message: string;
  }> => {
    const params = new URLSearchParams({ platform, keyword, dedup_mode: dedupMode, force_update: String(forceUpdate) });
    const response = await fetch(`${API_BASE}/crawler/check-duplicate?${params}`);
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || '检查重复失败');
    }
    return response.json();
  },

  // 清除去重缓存
  clearDedupCache: async (platform: string, itemType?: string): Promise<{ status: string; message: string }> => {
    const params = new URLSearchParams({ platform });
    if (itemType) params.append('item_type', itemType);
    const response = await fetch(`${API_BASE}/crawler/clear-dedup-cache?${params}`, {
      method: 'POST'
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || '清除缓存失败');
    }
    return response.json();
  }
};

// WebSocket连接（用于实时日志）
export function createWebSocketConnection(): WebSocket {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/logs`;
  return new WebSocket(wsUrl);
}
