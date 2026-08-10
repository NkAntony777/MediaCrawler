import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { baziOcrApi, type BatchJob, formatEta, formatTime } from '../api/baziOcr'
import '../styles/OcrPage.css'

export default function OcrJobPage() {
  const [searchParams] = useSearchParams()
  const jobId = searchParams.get('job_id') || ''
  const [job, setJob] = useState<BatchJob | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!jobId) return
    let cancelled = false
    const poll = async () => {
      try {
        const data = await baziOcrApi.getBatchStatus(jobId)
        if (!cancelled) setJob(data)
      } catch (err) {
        if (!cancelled) setError(`Failed to load job: ${(err as Error).message}`)
      }
    }
    poll()
    const timer = setInterval(poll, 2000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [jobId])

  if (!jobId) {
    return <div className="ocr-page"><div className="ocr-muted">缺少 job_id 参数</div></div>
  }

  const done =
    (job?.counts.done || 0) + (job?.counts.failed || 0) + (job?.counts.skipped || 0)

  return (
    <div className="ocr-page">
      <div className="ocr-topbar">
        <div className="ocr-topbar__title">
          <h1>任务详情</h1>
          <Link className="btn btn-secondary btn-sm" to="/ocr">
            返回仪表盘
          </Link>
        </div>
      </div>

      <section className="ocr-panel">
        <div className="ocr-job-header">
          <div>
            <div className="ocr-job-id">Job: {jobId}</div>
            <div className="ocr-muted">File: {job?.file || '-'}</div>
          </div>
          <span className={`ocr-status-pill ${job ? `ocr-status-pill--${job.status}` : ''}`}>
            Status: {job?.status || '-'}
          </span>
        </div>

        <div className="ocr-job-grid">
          <div className="ocr-job-card">
            <div className="ocr-job-card__title">进度</div>
            <div className="ocr-progress-bar">
              <div
                className="ocr-progress-fill"
                style={{ width: `${job?.progress.percent || 0}%` }}
              />
            </div>
            <div className="ocr-progress-meta">
              <span>{job?.progress.percent || 0}%</span>
              <span>Done {done} / {job?.counts.total || 0}</span>
              <span>Rate {job?.progress.rate || 0}/min</span>
              <span>ETA {formatEta(job?.progress.eta_sec)}</span>
            </div>
          </div>

          <div className="ocr-job-card">
            <div className="ocr-job-card__title">时间线</div>
            <div className="ocr-job-card__body">
              <div><span className="ocr-muted">创建</span> {formatTime(job?.created_at)}</div>
              <div><span className="ocr-muted">开始</span> {formatTime(job?.started_at)}</div>
              <div><span className="ocr-muted">结束</span> {formatTime(job?.ended_at)}</div>
              <div><span className="ocr-muted">心跳</span> {formatTime(job?.last_heartbeat)}</div>
            </div>
          </div>

          <div className="ocr-job-card">
            <div className="ocr-job-card__title">选项</div>
            <pre className="ocr-job-options">{job ? JSON.stringify(job.options, null, 2) : '-'}</pre>
          </div>
        </div>

        <div className="ocr-job-errors">
          <div className="ocr-job-card__title">最近错误</div>
          <pre className="ocr-muted">
            {job?.errors && job.errors.length > 0
              ? job.errors.map((item) => `${item.comment_id}: ${item.error}`).join('\n')
              : 'No errors.'}
          </pre>
        </div>

        {error && <div className="ocr-error-banner">{error}</div>}
      </section>
    </div>
  )
}
