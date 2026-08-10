// 八字 OCR API 接口(迁移自 apps/bazi_ocr_ui)

const API_BASE = '/api';

// 文件摘要信息
export interface FileSummaryItem {
  file: string;
  source: 'enriched' | 'data';
  with_images: number;
  ocr_done: number;
  ocr_missing: number;
  data_mtime: string;
  data_size: number;
  enriched_exists: boolean;
  enriched_mtime: string | null;
  enriched_size: number | null;
}

// 八字字段
export interface BaziFields {
  year_pillar: string;
  month_pillar: string;
  day_pillar: string;
  hour_pillar: string;
  gender: string;
  ocr_text: string;
  model: string;
  raw_response: string;
  updated_at?: string;
}

// 单条评论记录
export interface RecordItem {
  comment_id?: string;
  user_id?: string;
  content?: string;
  pictures?: string | string[];
  bazi_ocr?: BaziFields;
  [key: string]: unknown;
}

export interface RecordsResponse {
  total: number;
  filtered: number;
  offset: number;
  limit: number;
  records: RecordItem[];
}

// 单图 OCR 结果
export interface OcrResult {
  fields: BaziFields;
  ocr_text: string;
  raw_response: string;
  score?: number;
  model_used?: string;
  crop_used?: string;
  source?: string;
  attempts?: { model: string; label: string; score: number; source: string }[];
}

// 批量任务
export interface BatchJob {
  job_id: string;
  file: string;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed';
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  last_heartbeat: string | null;
  paused: boolean;
  counts: { total: number; done: number; failed: number; skipped: number };
  progress: { percent: number; rate: number; eta_sec: number | null };
  options: {
    only_missing: boolean;
    concurrency: number;
    max_items: number;
    retries: number;
    model_primary: string;
    model_fallback: string;
    rpm_limit: number;
    failed_only_ids: string[];
  };
  errors: { comment_id: string; error: string }[];
}

// 批量任务启动参数
export interface BatchStartPayload {
  file: string;
  only_missing: boolean;
  concurrency: number;
  rpm_limit: number;
  max_items: number;
  retries: number;
  model_primary: string;
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const baziOcrApi = {
  // 文件列表
  getFiles: async (): Promise<{ files: string[] }> => {
    return fetchJson(`${API_BASE}/files`);
  },

  // 文件摘要(OCR 覆盖统计)
  getFilesSummary: async (): Promise<{ files: FileSummaryItem[] }> => {
    return fetchJson(`${API_BASE}/files/summary`);
  },

  // 重置 OCR(可选备份)
  resetOcr: async (file: string, backup = true): Promise<{ ok: boolean }> => {
    return fetchJson(`${API_BASE}/files/reset_ocr`, {
      method: 'POST',
      body: JSON.stringify({ file, backup }),
    });
  },

  // 归档/删除 enriched 文件
  deleteEnriched: async (file: string, permanent = false): Promise<{ ok: boolean; deleted: boolean; trashed?: string }> => {
    return fetchJson(`${API_BASE}/files/delete_enriched`, {
      method: 'POST',
      body: JSON.stringify({ file, permanent }),
    });
  },

  // 分页读取记录
  getRecords: async (
    file: string,
    offset = 0,
    limit = 10,
    onlyWithImages = true,
  ): Promise<RecordsResponse> => {
    const params = new URLSearchParams({
      file,
      offset: String(offset),
      limit: String(limit),
      only_with_images: String(onlyWithImages),
    });
    return fetchJson(`${API_BASE}/records?${params.toString()}`);
  },

  // 单图 OCR
  runOcr: async (imageUrl: string, model: string): Promise<OcrResult> => {
    return fetchJson(`${API_BASE}/ocr`, {
      method: 'POST',
      body: JSON.stringify({ image_url: imageUrl, model }),
    });
  },

  // 图片代理 URL
  getImageUrl: (url: string): string => {
    return `${API_BASE}/image?url=${encodeURIComponent(url)}`;
  },

  // OCR 服务健康检查
  getOcrHealth: async (): Promise<{ status: string; latency_ms?: number; error?: string }> => {
    return fetchJson(`${API_BASE}/ocr/health`);
  },

  // 启动批量任务
  startBatch: async (payload: BatchStartPayload): Promise<{ job_id: string }> => {
    return fetchJson(`${API_BASE}/batch/start`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  pauseBatch: async (jobId: string): Promise<{ ok: boolean }> => {
    return fetchJson(`${API_BASE}/batch/pause`, {
      method: 'POST',
      body: JSON.stringify({ job_id: jobId }),
    });
  },

  resumeBatch: async (jobId: string): Promise<{ ok: boolean }> => {
    return fetchJson(`${API_BASE}/batch/resume`, {
      method: 'POST',
      body: JSON.stringify({ job_id: jobId }),
    });
  },

  stopBatch: async (jobId: string): Promise<{ ok: boolean }> => {
    return fetchJson(`${API_BASE}/batch/stop`, {
      method: 'POST',
      body: JSON.stringify({ job_id: jobId }),
    });
  },

  getBatchStatus: async (jobId: string): Promise<BatchJob> => {
    return fetchJson(`${API_BASE}/batch/status?job_id=${encodeURIComponent(jobId)}`);
  },

  listBatch: async (): Promise<{ jobs: BatchJob[] }> => {
    return fetchJson(`${API_BASE}/batch/list`);
  },

  // 仅重跑失败项
  retryFailed: async (jobId: string, options: Partial<BatchStartPayload> = {}): Promise<{ job_id: string }> => {
    return fetchJson(`${API_BASE}/batch/retry_failed`, {
      method: 'POST',
      body: JSON.stringify({ job_id: jobId, ...options }),
    });
  },

  // 失败导出下载链接
  getFailedExportUrl: (jobId: string, format: 'json' | 'csv'): string => {
    return `${API_BASE}/batch/failed_export?job_id=${encodeURIComponent(jobId)}&format=${format}`;
  },

  // 手动保存 OCR 结果
  saveRecord: async (payload: {
    file: string;
    comment_id: string;
    fields: Record<string, string>;
    ocr_text: string;
    model: string;
    raw_response: string;
  }): Promise<{ ok: boolean; output_file: string }> => {
    return fetchJson(`${API_BASE}/save`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

// 展示工具函数
export function formatSize(bytes: number | null | undefined): string {
  if (!bytes && bytes !== 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '-';
  return value.replace('T', ' ').replace('Z', '');
}

export function formatEta(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '-';
  return `${Math.ceil(seconds / 60)}m`;
}
