import { useCallback, useEffect, useRef, useState } from 'react'
import {
  baziOcrApi,
  type BatchJob,
  type BaziFields,
  type FileSummaryItem,
  type OcrResult,
  type RecordItem,
  formatEta,
  formatSize,
  formatTime,
} from '../api/baziOcr'
import '../styles/OcrPage.css'

const MODELS = ['Qwen/Qwen3-VL-32B-Instruct', 'zai-org/GLM-4.6V']

// 记录行组件:图片 + 内容 + 可编辑四柱字段 + OCR 文本 + Run/Save
function RecordRow({
  record,
  file,
  model,
}: {
  record: RecordItem
  file: string
  model: string
}) {
  const existing = record.bazi_ocr || {}
  const [fields, setFields] = useState<Record<string, string>>({
    year_pillar: existing.year_pillar || '',
    month_pillar: existing.month_pillar || '',
    day_pillar: existing.day_pillar || '',
    hour_pillar: existing.hour_pillar || '',
    gender: existing.gender || '',
  })
  const [ocrText, setOcrText] = useState(existing.ocr_text || '')
  const [modelUsed, setModelUsed] = useState(existing.model || '')
  const [rawResponse, setRawResponse] = useState(existing.raw_response || '')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const imageUrl = normalizeImage(record.pictures)

  const setField = (key: string, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }))
  }

  const handleRun = async () => {
    if (!imageUrl || busy) return
    setBusy(true)
    setStatus('Running OCR...')
    try {
      const result: OcrResult = await baziOcrApi.runOcr(imageUrl, model)
      const f = result.fields || {}
      setFields({
        year_pillar: f.year_pillar || '',
        month_pillar: f.month_pillar || '',
        day_pillar: f.day_pillar || '',
        hour_pillar: f.hour_pillar || '',
        gender: f.gender || '',
      })
      setOcrText(result.ocr_text || '')
      setModelUsed(result.model_used || model)
      setRawResponse(result.raw_response || '')
      setStatus(
        `OCR done (${result.model_used || model}, ${result.crop_used || 'full'}, score ${result.score ?? '-'})`
      )
    } catch (err) {
      setStatus(`OCR failed: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const handleSave = async () => {
    if (busy) return
    setBusy(true)
    setStatus('Saving...')
    try {
      await baziOcrApi.saveRecord({
        file,
        comment_id: record.comment_id || '',
        fields,
        ocr_text: ocrText,
        model: modelUsed || model,
        raw_response: rawResponse,
      })
      setStatus('Saved')
    } catch (err) {
      setStatus(`Save failed: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const fieldInputs: { key: string; label: string }[] = [
    { key: 'year_pillar', label: '年柱' },
    { key: 'month_pillar', label: '月柱' },
    { key: 'day_pillar', label: '日柱' },
    { key: 'hour_pillar', label: '时柱' },
    { key: 'gender', label: '性别' },
  ]

  return (
    <div className="ocr-record">
      <div className="ocr-record__left">
        {imageUrl ? (
          <img
            className="ocr-record__image"
            src={baziOcrApi.getImageUrl(imageUrl)}
            alt={record.comment_id || 'image'}
          />
        ) : (
          <div className="ocr-record__image ocr-record__image--empty">No image</div>
        )}
      </div>
      <div className="ocr-record__right">
        <div className="ocr-record__meta">
          <span>Comment: {record.comment_id || '-'}</span>
          <span>User: {record.user_id || '-'}</span>
        </div>
        <div className="ocr-record__content">{record.content || ''}</div>
        <div className="ocr-record__fields">
          {fieldInputs.map(({ key, label }) => (
            <label key={key} className="ocr-field">
              <span>{label}</span>
              <input
                value={fields[key] || ''}
                onChange={(e) => setField(key, e.target.value)}
              />
            </label>
          ))}
        </div>
        <textarea
          className="ocr-record__ocr"
          value={ocrText}
          onChange={(e) => setOcrText(e.target.value)}
          rows={2}
          placeholder="OCR text"
        />
        <div className="ocr-record__actions">
          <button className="btn btn-primary" onClick={handleRun} disabled={busy || !imageUrl}>
            Run OCR
          </button>
          <button className="btn btn-secondary" onClick={handleSave} disabled={busy}>
            Save
          </button>
          <span className={`ocr-record__status ${status.startsWith('OCR failed') || status.startsWith('Save failed') ? 'ocr-record__status--error' : ''}`}>
            {status}
          </span>
        </div>
      </div>
    </div>
  )
}

// 取图片首张 URL(兼容数组/字符串/逗号分隔)
function normalizeImage(value: unknown): string {
  if (Array.isArray(value)) {
    return (value[0] as string) || ''
  }
  if (typeof value === 'string') {
    return value.split(',')[0].trim()
  }
  return ''
}

export default function OcrPage() {
  const [files, setFiles] = useState<string[]>([])
  const [summaryMap, setSummaryMap] = useState<Record<string, FileSummaryItem>>({})
  const [file, setFile] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 10
  const [onlyImages, setOnlyImages] = useState(true)
  const [model, setModel] = useState(MODELS[0])
  const [records, setRecords] = useState<RecordItem[]>([])
  const [filtered, setFiltered] = useState(0)

  const [jobs, setJobs] = useState<BatchJob[]>([])
  const [currentJobId, setCurrentJobId] = useState('')
  const [jobStatus, setJobStatus] = useState<BatchJob | null>(null)
  const [apiHealth, setApiHealth] = useState<{ status: string; latency_ms?: number } | null>(null)
  const [batchError, setBatchError] = useState('')

  // 加载文件列表 / 摘要 / 任务列表
  const loadFiles = useCallback(async () => {
    try {
      const data = await baziOcrApi.getFiles()
      setFiles(data.files)
      setFile((prev) => (prev && data.files.includes(prev) ? prev : data.files[0] || ''))
    } catch {
      /* 数据目录不存在时静默 */
    }
  }, [])

  const loadSummary = useCallback(async () => {
    try {
      const data = await baziOcrApi.getFilesSummary()
      const map: Record<string, FileSummaryItem> = {}
      data.files.forEach((item) => {
        map[item.file] = item
      })
      setSummaryMap(map)
    } catch {
      setSummaryMap({})
    }
  }, [])

  const loadJobs = useCallback(async () => {
    try {
      const data = await baziOcrApi.listBatch()
      setJobs(data.jobs)
    } catch (err) {
      setBatchError(`Failed to load jobs: ${(err as Error).message}`)
    }
  }, [])

  const loadRecords = useCallback(
    async (f: string, off: number) => {
      if (!f) return
      try {
        const data = await baziOcrApi.getRecords(f, off, limit, onlyImages)
        setRecords(data.records)
        setFiltered(data.filtered)
      } catch (err) {
        setRecords([])
        setFiltered(0)
        setBatchError(`Failed to load records: ${(err as Error).message}`)
      }
    },
    [onlyImages, limit]
  )

  // 健康检查轮询
  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      try {
        const data = await baziOcrApi.getOcrHealth()
        if (!cancelled) setApiHealth(data)
      } catch {
        if (!cancelled) setApiHealth({ status: 'error' })
      }
    }
    poll()
    const timer = setInterval(poll, 10000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  // 初始加载
  useEffect(() => {
    loadFiles()
    loadSummary()
    loadJobs()
  }, [loadFiles, loadSummary, loadJobs])

  // 文件变化时加载记录
  useEffect(() => {
    setOffset(0)
    loadRecords(file, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, onlyImages, loadRecords])

  // 当前任务状态轮询
  useEffect(() => {
    if (!currentJobId) return
    let cancelled = false
    const poll = async () => {
      try {
        const data = await baziOcrApi.getBatchStatus(currentJobId)
        if (!cancelled) setJobStatus(data)
      } catch {
        if (!cancelled) setJobStatus(null)
      }
    }
    poll()
    const timer = setInterval(poll, 2000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [currentJobId])

  const summary = file ? summaryMap[file] : undefined
  const info = summary

  const handleOpenFile = (name: string) => {
    setFile(name)
    setOffset(0)
  }

  const handleResetOcr = async (name: string) => {
    if (!window.confirm(`Reset OCR for ${name}? A backup will be saved.`)) return
    try {
      await baziOcrApi.resetOcr(name, true)
      await loadSummary()
      await loadRecords(file, offset)
    } catch (err) {
      setBatchError(`Reset failed: ${(err as Error).message}`)
    }
  }

  const handleDeleteEnriched = async (name: string) => {
    if (!window.confirm(`Archive enriched file for ${name}?`)) return
    try {
      await baziOcrApi.deleteEnriched(name, false)
      await loadSummary()
      await loadRecords(file, offset)
    } catch (err) {
      setBatchError(`Archive failed: ${(err as Error).message}`)
    }
  }

  const handleStartBatch = async () => {
    if (!file) return
    setBatchError('')
    try {
      const data = await baziOcrApi.startBatch({
        file,
        only_missing: onlyMissingRef.current,
        concurrency: Number(concurrencyRef.current || 1),
        rpm_limit: Number(rpmRef.current || 0),
        max_items: Number(maxItemsRef.current || 0),
        retries: 2,
        model_primary: model,
      })
      setCurrentJobId(data.job_id)
      localStorage.setItem('bazi_job_id', data.job_id)
      await loadJobs()
    } catch (err) {
      setBatchError(`Failed to start: ${(err as Error).message}`)
    }
  }

  const handlePause = async () => {
    if (!currentJobId) return
    await baziOcrApi.pauseBatch(currentJobId)
  }

  const handleResume = async () => {
    if (!currentJobId) return
    await baziOcrApi.resumeBatch(currentJobId)
  }

  const handleStop = async () => {
    if (!currentJobId) return
    await baziOcrApi.stopBatch(currentJobId)
  }

  const handleLoadJob = () => {
    if (!jobSelectRef.current) return
    setCurrentJobId(jobSelectRef.current)
    localStorage.setItem('bazi_job_id', jobSelectRef.current)
  }

  const handleRetryFailed = async () => {
    const jobId = currentJobId || jobSelectRef.current
    if (!jobId) return
    try {
      const data = await baziOcrApi.retryFailed(jobId, {
        concurrency: Number(concurrencyRef.current || 1),
        rpm_limit: Number(rpmRef.current || 0),
        retries: 2,
        model_primary: model,
      })
      setCurrentJobId(data.job_id)
      localStorage.setItem('bazi_job_id', data.job_id)
      await loadJobs()
    } catch (err) {
      setBatchError(`Retry failed: ${(err as Error).message}`)
    }
  }

  // 任务列表恢复上次任务
  useEffect(() => {
    const saved = localStorage.getItem('bazi_job_id')
    if (saved) setCurrentJobId(saved)
  }, [])

  const jobSelectRef = useRef('')
  const onlyMissingRef = useRef(true)
  const concurrencyRef = useRef('6')
  const rpmRef = useRef('1200')
  const maxItemsRef = useRef('0')

  const jobDone =
    (jobStatus?.counts.done || 0) +
    (jobStatus?.counts.failed || 0) +
    (jobStatus?.counts.skipped || 0)

  const apiConnected = apiHealth?.status === 'ok'

  return (
    <div className="ocr-page">
      {/* 顶部控制条 */}
      <div className="ocr-topbar">
        <div className="ocr-topbar__title">
          <h1>八字 OCR</h1>
          <span className={`ocr-status-pill ${apiConnected ? 'ocr-status-pill--ok' : 'ocr-status-pill--error'}`}>
            {apiConnected
              ? `API: Connected (${apiHealth.latency_ms}ms)`
              : apiHealth
                ? 'API: Error'
                : 'API: Checking...'}
          </span>
        </div>
        <div className="ocr-topbar__controls">
          <select value={file} onChange={(e) => setFile(e.target.value)}>
            {files.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <label className="ocr-checkbox">
            <input type="checkbox" checked={onlyImages} onChange={(e) => setOnlyImages(e.target.checked)} />
            仅看有图
          </label>
        </div>
      </div>

      {/* 统计卡 */}
      <div className="ocr-stats">
        <div className="ocr-stat-card">
          <div className="ocr-stat-label">有图记录</div>
          <div className="ocr-stat-value">{info?.with_images ?? '-'}</div>
          <div className="ocr-stat-sub">当前文件</div>
        </div>
        <div className="ocr-stat-card ocr-stat-card--accent">
          <div className="ocr-stat-label">OCR 完成</div>
          <div className="ocr-stat-value">{info?.ocr_done ?? '-'}</div>
          <div className="ocr-stat-sub">已增强记录</div>
        </div>
        <div className="ocr-stat-card ocr-stat-card--warning">
          <div className="ocr-stat-label">OCR 缺失</div>
          <div className="ocr-stat-value">{info?.ocr_missing ?? '-'}</div>
          <div className="ocr-stat-sub">可批量处理</div>
        </div>
        <div className="ocr-stat-card">
          <div className="ocr-stat-label">数据源</div>
          <div className="ocr-stat-value">{info?.source ?? '-'}</div>
          <div className="ocr-stat-sub">data / data_enriched</div>
        </div>
      </div>

      {/* 文件管理 */}
      <section className="ocr-panel">
        <div className="ocr-panel__header">
          <h2>文件管理</h2>
          <button
            className="btn btn-secondary"
            onClick={() => {
              loadFiles()
              loadSummary()
            }}
          >
            刷新
          </button>
        </div>
        <div className="ocr-table-wrap">
          <table className="ocr-table">
            <thead>
              <tr>
                <th>文件</th>
                <th>有图</th>
                <th>已做</th>
                <th>缺失</th>
                <th>源</th>
                <th>更新时间</th>
                <th>大小</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(summaryMap).length === 0 ? (
                <tr>
                  <td colSpan={8} className="ocr-muted">
                    未找到数据文件
                  </td>
                </tr>
              ) : (
                Object.values(summaryMap).map((item) => (
                  <tr key={item.file}>
                    <td className="ocr-file-name">{item.file}</td>
                    <td>{item.with_images ?? 0}</td>
                    <td>{item.ocr_done ?? 0}</td>
                    <td>{item.ocr_missing ?? 0}</td>
                    <td>
                      <span className={`ocr-file-pill ${item.source === 'data' ? 'ocr-file-pill--warning' : ''}`}>
                        {item.source}
                      </span>
                    </td>
                    <td>{formatTime(item.enriched_mtime || item.data_mtime)}</td>
                    <td>{formatSize(item.enriched_size || item.data_size)}</td>
                    <td className="ocr-actions">
                      <button className="btn btn-primary btn-sm" onClick={() => handleOpenFile(item.file)}>
                        Open
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => handleResetOcr(item.file)}>
                        Reset OCR
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteEnriched(item.file)}>
                        Archive
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 批量 OCR */}
      <section className="ocr-panel">
        <div className="ocr-panel__header">
          <h2>批量 OCR</h2>
        </div>
        <div className="ocr-batch">
          <div className="ocr-batch__row">
            <select
              value={jobSelectRef.current}
              onChange={(e) => (jobSelectRef.current = e.target.value)}
            >
              <option value="">选择任务...</option>
              {jobs.map((job) => (
                <option key={job.job_id} value={job.job_id}>
                  {`${job.job_id.slice(0, 8)} | ${job.file} | ${job.status}`}
                </option>
              ))}
            </select>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadJob}>
              Load Job
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const jobId = currentJobId || jobSelectRef.current
                if (jobId) window.open(`/ocr/job?job_id=${encodeURIComponent(jobId)}`, '_blank')
              }}
            >
              Job Details
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleRetryFailed}>
              Retry Failed
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const jobId = currentJobId || jobSelectRef.current
                if (jobId) window.open(baziOcrApi.getFailedExportUrl(jobId, 'json'), '_blank')
              }}
            >
              导出失败 (JSON)
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const jobId = currentJobId || jobSelectRef.current
                if (jobId) window.open(baziOcrApi.getFailedExportUrl(jobId, 'csv'), '_blank')
              }}
            >
              导出失败 (CSV)
            </button>
          </div>
          <div className="ocr-batch__row">
            <label className="ocr-field">
              <span>并发</span>
              <input
                type="number"
                min={1}
                max={20}
                defaultValue="6"
                onChange={(e) => (concurrencyRef.current = e.target.value)}
              />
            </label>
            <label className="ocr-field">
              <span>RPM 限制</span>
              <input
                type="number"
                min={1}
                max={2000}
                defaultValue="1200"
                onChange={(e) => (rpmRef.current = e.target.value)}
              />
            </label>
            <label className="ocr-field">
              <span>Max Items</span>
              <input
                type="number"
                min={0}
                defaultValue="0"
                onChange={(e) => (maxItemsRef.current = e.target.value)}
              />
            </label>
            <label className="ocr-checkbox">
              <input
                type="checkbox"
                defaultChecked
                onChange={(e) => (onlyMissingRef.current = e.target.checked)}
              />
              仅处理缺失
            </label>
          </div>
          <div className="ocr-batch__actions">
            <button className="btn btn-primary" onClick={handleStartBatch}>
              Start Batch
            </button>
            <button className="btn btn-secondary" onClick={handlePause} disabled={!currentJobId}>
              Pause
            </button>
            <button className="btn btn-secondary" onClick={handleResume} disabled={!currentJobId}>
              Resume
            </button>
            <button className="btn btn-danger" onClick={handleStop} disabled={!currentJobId}>
              Stop
            </button>
          </div>
          {currentJobId && (
            <div className="ocr-batch__progress">
              <div className="ocr-progress-bar">
                <div
                  className="ocr-progress-fill"
                  style={{ width: `${jobStatus?.progress.percent || 0}%` }}
                />
              </div>
              <div className="ocr-progress-meta">
                <span>{jobStatus?.progress.percent || 0}%</span>
                <span>Done {jobDone} / {jobStatus?.counts.total || 0}</span>
                <span>Rate {jobStatus?.progress.rate || 0}/min</span>
                <span>ETA {formatEta(jobStatus?.progress.eta_sec)}</span>
              </div>
              <div className="ocr-errors">
                {jobStatus?.errors && jobStatus.errors.length > 0
                  ? jobStatus.errors.map((item) => `${item.comment_id}: ${item.error}`).join('\n')
                  : 'No errors.'}
              </div>
            </div>
          )}
          {batchError && <div className="ocr-error-banner">{batchError}</div>}
        </div>
      </section>

      {/* 记录列表 */}
      <section className="ocr-panel">
        <div className="ocr-panel__header">
          <h2>记录列表</h2>
          <div className="ocr-pager">
            <button
              className="btn btn-secondary btn-sm"
              disabled={offset === 0}
              onClick={() => {
                const next = Math.max(0, offset - limit)
                setOffset(next)
                loadRecords(file, next)
              }}
            >
              Prev
            </button>
            <span className="ocr-muted">
              {filtered === 0 ? '0' : `${offset + 1}-${Math.min(offset + limit, filtered)}`} of {filtered}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={offset + limit >= filtered}
              onClick={() => {
                const next = offset + limit
                setOffset(next)
                loadRecords(file, next)
              }}
            >
              Next
            </button>
          </div>
        </div>
        <div className="ocr-records">
          {records.length === 0 ? (
            <div className="ocr-muted">无记录</div>
          ) : (
            records.map((record, index) => (
              <RecordRow key={record.comment_id || `${file}-${offset}-${index}`} record={record} file={file} model={model} />
            ))
          )}
        </div>
      </section>
    </div>
  )
}
