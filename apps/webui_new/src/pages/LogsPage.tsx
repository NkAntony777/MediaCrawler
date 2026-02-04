import { useState, useEffect, useRef, useCallback } from 'react'
import { FileText, RotateCw, Trash2, Download, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react'
import { crawlerApi, LogEntry } from '../api/crawler'
import '../styles/LogsPage.css'

const LogsPage = () => {
  const MAX_UI_LOGS = 200
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [autoScroll, setAutoScroll] = useState(true)
  const [filter, setFilter] = useState<'all' | 'info' | 'success' | 'warning' | 'error'>('all')
  const [source, setSource] = useState<'memory' | 'file'>('memory')
  const [logLimit, setLogLimit] = useState(200)
  const [logOffset, setLogOffset] = useState(0)
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [totalCount, setTotalCount] = useState(0)
  const [clearedAfterId, setClearedAfterId] = useState<number | null>(null)
  const logsEndRef = useRef<HTMLDivElement>(null)
  const logsContainerRef = useRef<HTMLDivElement>(null)

  // 获取日志
  const fetchLogs = useCallback(async () => {
    try {
      setIsLoading(true)
      if (source === 'file') {
        const response = await crawlerApi.getLogHistory(logDate, logLimit, logOffset)
        const bounded = response.logs.length > MAX_UI_LOGS
          ? response.logs.slice(0, MAX_UI_LOGS)
          : response.logs
        setLogs(bounded)
        setTotalCount(response.total)
      } else {
        const response = await crawlerApi.getLogs(logLimit)
        const bounded = response.logs.length > MAX_UI_LOGS
          ? response.logs.slice(-MAX_UI_LOGS)
          : response.logs
        setLogs(bounded)
        setTotalCount(response.logs.length)
      }
    } catch (err) {
      console.error('获取日志失败:', err)
    } finally {
      setIsLoading(false)
    }
  }, [source, logDate, logLimit, logOffset])

  // 初始加载和定时刷新
  useEffect(() => {
    fetchLogs()
    if (source !== 'memory') return
    const interval = setInterval(fetchLogs, 2000)
    return () => clearInterval(interval)
  }, [fetchLogs, source])

  // 切换来源时重置前端清空标记
  useEffect(() => {
    if (source === 'file') {
      setClearedAfterId(null)
    }
  }, [source])

  // 自动滚动
  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs, autoScroll])

  // 前端日志自动裁剪（避免堆积造成卡顿）
  useEffect(() => {
    if (logs.length > MAX_UI_LOGS) {
      const bounded = source === 'file'
        ? logs.slice(0, MAX_UI_LOGS)
        : logs.slice(-MAX_UI_LOGS)
      setLogs(bounded)
    }
  }, [logs, source])

  // 自动清空显示（达到上限后仅清前端显示）
  useEffect(() => {
    if (source !== 'memory') return
    if (logs.length === 0) return
    const visible = logs.filter((log) => clearedAfterId === null || log.id > clearedAfterId)
    if (visible.length >= MAX_UI_LOGS) {
      const lastId = visible[visible.length - 1]?.id ?? null
      if (lastId !== null) {
        setClearedAfterId(lastId)
        setLogs([])
        setTotalCount(0)
      }
    }
  }, [logs, source, clearedAfterId])

  // 处理手动滚动
  const handleScroll = () => {
    if (logsContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = logsContainerRef.current
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50
      setAutoScroll(isAtBottom)
    }
  }

  // 清空日志显示
  const handleClear = async () => {
    try {
      if (source === 'memory') {
        await crawlerApi.clearLogs()
      }
    } catch (err) {
      console.error('清空日志失败:', err)
    } finally {
      const lastId = logs.length ? logs[logs.length - 1].id : null
      if (source === 'memory' && lastId !== null) {
        setClearedAfterId(lastId)
      }
      setLogs([])
      setTotalCount(0)
    }
  }


  // 导出日志
  const handleExport = () => {
    const logText = logs.map(log => `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.message}`).join('\n')
    const blob = new Blob([logText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mediacrawler-logs-${new Date().toISOString().slice(0, 10)}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // 过滤日志
  const visibleLogs = logs.filter((log) => clearedAfterId === null || log.id > clearedAfterId)
  const filteredLogs = filter === 'all'
    ? visibleLogs
    : visibleLogs.filter(log => log.level === filter)

  // 获取日志级别图标
  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error':
        return <AlertCircle size={14} className="log-icon error" />
      case 'warning':
        return <AlertTriangle size={14} className="log-icon warning" />
      case 'success':
        return <CheckCircle2 size={14} className="log-icon success" />
      default:
        return <Info size={14} className="log-icon info" />
    }
  }

  // 获取日志级别样式
  const getLevelClass = (level: string) => {
    switch (level) {
      case 'error':
        return 'log-level-error'
      case 'warning':
        return 'log-level-warning'
      case 'success':
        return 'log-level-success'
      default:
        return 'log-level-info'
    }
  }

  // 统计各级别日志数量
  const stats = {
    all: visibleLogs.length,
    error: visibleLogs.filter(l => l.level === 'error').length,
    warning: visibleLogs.filter(l => l.level === 'warning').length,
    success: visibleLogs.filter(l => l.level === 'success').length,
    info: visibleLogs.filter(l => l.level === 'info' || l.level === 'debug').length,
  }

  return (
    <div className="logs-page">
      {/* 页面标题 */}
      <div className="page-header">
        <h1 className="page-title">实时日志</h1>
        <p className="page-description">查看爬虫运行日志和状态信息</p>
      </div>

      {/* 统计卡片 */}
      <div className="logs-stats">
        <button 
          className={`log-stat-card ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          <span className="log-stat-value">{stats.all}</span>
          <span className="log-stat-label">全部日志</span>
        </button>
        <button 
          className={`log-stat-card ${filter === 'error' ? 'active error' : ''}`}
          onClick={() => setFilter('error')}
        >
          <span className="log-stat-value">{stats.error}</span>
          <span className="log-stat-label">错误</span>
        </button>
        <button 
          className={`log-stat-card ${filter === 'warning' ? 'active warning' : ''}`}
          onClick={() => setFilter('warning')}
        >
          <span className="log-stat-value">{stats.warning}</span>
          <span className="log-stat-label">警告</span>
        </button>
        <button 
          className={`log-stat-card ${filter === 'success' ? 'active success' : ''}`}
          onClick={() => setFilter('success')}
        >
          <span className="log-stat-value">{stats.success}</span>
          <span className="log-stat-label">成功</span>
        </button>
        <button 
          className={`log-stat-card ${filter === 'info' ? 'active info' : ''}`}
          onClick={() => setFilter('info')}
        >
          <span className="log-stat-value">{stats.info}</span>
          <span className="log-stat-label">信息</span>
        </button>
      </div>

      {/* 工具栏 */}
      <div className="logs-toolbar">
        <div className="toolbar-left">
          <button 
            className="btn btn-secondary"
            onClick={fetchLogs}
            disabled={isLoading}
          >
            <RotateCw size={16} className={isLoading ? 'icon-spin' : ''} />
            刷新
          </button>
          <button 
            className="btn btn-secondary"
            onClick={handleClear}
          >
            <Trash2 size={16} />
            清空显示
          </button>
          <div className="toolbar-field">
            <label>来源</label>
            <select value={source} onChange={(e) => setSource(e.target.value as 'memory' | 'file')}>
              <option value="memory">实时</option>
              <option value="file">持久化</option>
            </select>
          </div>
          {source === 'file' && (
            <div className="toolbar-field">
              <label>日期</label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
              />
            </div>
          )}
          <div className="toolbar-field">
            <label>行数</label>
            <input
              type="number"
              min={0}
              value={logLimit}
              onChange={(e) => setLogLimit(Math.min(MAX_UI_LOGS, Number(e.target.value || 0)))}
            />
          </div>
          {source === 'file' && (
            <div className="toolbar-field">
              <label>起始</label>
              <input
                type="number"
                min={0}
                value={logOffset}
                onChange={(e) => setLogOffset(Number(e.target.value || 0))}
              />
            </div>
          )}
          {source === 'file' && (
            <span className="toolbar-hint">共 {totalCount} 行</span>
          )}
        </div>
        <div className="toolbar-right">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            自动滚动
          </label>
          <button 
            className="btn btn-primary"
            onClick={handleExport}
          >
            <Download size={16} />
            导出日志
          </button>
        </div>
      </div>

      {/* 日志列表 */}
      <div className="card logs-card">
        <div 
          className="logs-container"
          ref={logsContainerRef}
          onScroll={handleScroll}
        >
          {filteredLogs.length === 0 ? (
            <div className="logs-empty">
              <FileText size={48} className="empty-icon" />
              <p>暂无日志</p>
              <span>启动爬虫后将在此处显示运行日志</span>
            </div>
          ) : (
            <div className="logs-list">
              {filteredLogs.map((log) => (
                <div key={log.id} className={`log-item ${getLevelClass(log.level)}`}>
                  <div className="log-header">
                    {getLevelIcon(log.level)}
                    <span className="log-timestamp">{log.timestamp}</span>
                    <span className={`log-level-badge ${log.level}`}>
                      {log.level.toUpperCase()}
                    </span>
                  </div>
                  <div className="log-message">{log.message}</div>
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default LogsPage
