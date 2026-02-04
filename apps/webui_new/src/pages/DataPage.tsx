import { useState, useEffect, useCallback, useMemo } from 'react'
import { 
  Database, 
  Download, 
  Trash2, 
  RefreshCw, 
  FileJson, 
  FileSpreadsheet, 
  FolderOpen, 
  AlertCircle,
  Eye,
  X,
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Columns,
  Filter,
  RotateCcw,
  Maximize2,
  Minimize2
} from 'lucide-react'
import { crawlerApi } from '../api/crawler'
import '../styles/DataPage.css'

// 数据文件信息
interface DataFile {
  name: string;
  path: string;
  platform: string;
  type: string;
  size: number;
  sizeFormatted: string;
  modified: string;
  records: number | null;
}

// 预览数据
interface PreviewData {
  data: any[];
  total: number;
  columns?: string[];
  offset: number;
  limit: number;
  has_more: boolean;
}

// 排序状态
interface SortState {
  column: string | null;
  order: 'asc' | 'desc';
}

const DataPage = () => {
  const [files, setFiles] = useState<DataFile[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all')
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [refreshInterval, setRefreshInterval] = useState(5000)
  
  // 预览相关状态
  const [previewFile, setPreviewFile] = useState<DataFile | null>(null)
  const [previewData, setPreviewData] = useState<PreviewData | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = useState(false)
  const [previewPage, setPreviewPage] = useState(1)
  const [previewPageSize, setPreviewPageSize] = useState(50)
  const [previewSearch, setPreviewSearch] = useState('')
  const [previewSearchInput, setPreviewSearchInput] = useState('')
  const [sort, setSort] = useState<SortState>({ column: null, order: 'asc' })
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set())
  const [showColumnSelector, setShowColumnSelector] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})

  // 计算总页数
  const totalPages = useMemo(() => {
    if (!previewData) return 1
    return Math.ceil(previewData.total / previewPageSize)
  }, [previewData, previewPageSize])

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // 格式化时间
  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp * 1000)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatCellValue = (value: any): string => {
    if (value === null || value === undefined) return '-'
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean') return String(value)
    try {
      return JSON.stringify(value)
    } catch (err) {
      return String(value)
    }
  }

  const formatCellPreview = (value: any, maxLength = 100): string => {
    const text = formatCellValue(value)
    return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
  }

  // 从路径推断平台
  const getPlatformFromPath = (path: string): string => {
    const platforms = ['bili', 'xhs', 'dy', 'ks', 'wb', 'tieba', 'zhihu']
    for (const platform of platforms) {
      if (path.toLowerCase().includes(platform)) {
        return platform
      }
    }
    return 'unknown'
  }

  // 从文件名推断类型
  const getTypeFromName = (name: string): string => {
    if (name.includes('comment')) return 'comments'
    if (name.includes('content') || name.includes('video') || name.includes('note')) return 'contents'
    if (name.includes('creator') || name.includes('user')) return 'creators'
    return 'other'
  }

  // 获取文件图标
  const getFileIcon = (filename: string) => {
    if (filename.endsWith('.json')) return <FileJson size={20} className="file-icon json" />
    if (filename.endsWith('.csv')) return <FileText size={20} className="file-icon csv" />
    if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) return <FileSpreadsheet size={20} className="file-icon excel" />
    return <FileText size={20} className="file-icon" />
  }

  // 加载数据
  const loadData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/data/files')
      if (!response.ok) {
        throw new Error('获取数据文件失败')
      }
      
      const data = await response.json()
      
      // 转换数据格式
      const formattedFiles: DataFile[] = data.files.map((file: any) => ({
        name: file.name,
        path: file.path,
        platform: getPlatformFromPath(file.path),
        type: getTypeFromName(file.name),
        size: file.size,
        sizeFormatted: formatFileSize(file.size),
        modified: formatTime(file.modified_at),
        records: file.record_count
      }))
      
      setFiles(formattedFiles)
    } catch (err) {
      console.error('加载数据失败:', err)
      setError(err instanceof Error ? err.message : '加载失败')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // 加载预览数据
  const loadPreview = useCallback(async () => {
    if (!previewFile) return
    
    setIsPreviewLoading(true)
    const offset = (previewPage - 1) * previewPageSize
    
    try {
      const data = await crawlerApi.previewFile(
        previewFile.path,
        previewPageSize,
        offset,
        previewSearch || undefined,
        sort.column || undefined,
        sort.order
      )
      setPreviewData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '预览失败')
    } finally {
      setIsPreviewLoading(false)
    }
  }, [previewFile, previewPage, previewPageSize, previewSearch, sort])

  // 当预览参数变化时重新加载
  useEffect(() => {
    loadPreview()
  }, [loadPreview])

  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(() => {
      loadData()
      if (previewFile) {
        loadPreview()
      }
    }, refreshInterval)
    return () => clearInterval(interval)
  }, [autoRefresh, refreshInterval, loadData, loadPreview, previewFile])

  // 下载文件
  const handleDownload = (filePath: string) => {
    window.open(`/api/data/download/${encodeURIComponent(filePath)}`, '_blank')
  }

  // 打开预览
  const handlePreview = async (file: DataFile) => {
    setPreviewFile(file)
    setPreviewPage(1)
    setPreviewSearch('')
    setPreviewSearchInput('')
    setSort({ column: null, order: 'asc' })
    setHiddenColumns(new Set())
  }

  // 关闭预览
  const closePreview = () => {
    setPreviewFile(null)
    setPreviewData(null)
    setPreviewSearch('')
    setPreviewSearchInput('')
    setSort({ column: null, order: 'asc' })
    setHiddenColumns(new Set())
    setIsFullscreen(false)
  }

  // 删除文件
  const handleDelete = async (file: DataFile) => {
    if (!confirm(`确定要删除文件 "${file.name}" 吗？\n\n此操作不可恢复！`)) {
      return
    }
    
    try {
      await crawlerApi.deleteFile(file.path)
      setFiles(files.filter(f => f.path !== file.path))
      if (previewFile?.path === file.path) {
        closePreview()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败')
    }
  }

  // 处理排序
  const handleSort = (column: string) => {
    setSort(prev => ({
      column,
      order: prev.column === column && prev.order === 'asc' ? 'desc' : 'asc'
    }))
    setPreviewPage(1)
  }

  // 处理搜索
  const handleSearch = () => {
    setPreviewSearch(previewSearchInput)
    setPreviewPage(1)
  }

  // 清空搜索
  const clearSearch = () => {
    setPreviewSearchInput('')
    setPreviewSearch('')
    setPreviewPage(1)
  }

  // 跳转到指定页
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setPreviewPage(page)
    }
  }

  // 切换列显示
  const toggleColumn = (column: string) => {
    setHiddenColumns(prev => {
      const next = new Set(prev)
      if (next.has(column)) {
        next.delete(column)
      } else {
        next.add(column)
      }
      return next
    })
  }

  // 显示所有列
  const showAllColumns = () => {
    setHiddenColumns(new Set())
  }

  // 获取可见列
  const getVisibleColumns = (): string[] => {
    if (!previewData?.columns) return []
    return previewData.columns.filter(col => !hiddenColumns.has(col))
  }

  // 处理列宽调整
  const handleResizeStart = (column: string, e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = columnWidths[column] || 150

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = Math.max(80, startWidth + e.clientX - startX)
      setColumnWidths(prev => ({ ...prev, [column]: newWidth }))
    }

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  // 重置列宽
  const resetColumnWidths = () => {
    setColumnWidths({})
  }

  const filteredFiles = selectedPlatform === 'all' 
    ? files 
    : files.filter(f => f.platform === selectedPlatform)

  const platforms = [
    { id: 'all', name: '全部平台', icon: '🌐' },
    { id: 'bili', name: 'Bilibili', icon: '📺' },
    { id: 'xhs', name: '小红书', icon: '📕' },
    { id: 'dy', name: '抖音', icon: '🎵' },
    { id: 'ks', name: '快手', icon: '🎬' },
    { id: 'wb', name: '微博', icon: '🌐' },
  ]

  const totalSize = filteredFiles.reduce((sum, f) => sum + f.size, 0)
  const totalRecords = filteredFiles.reduce((sum, f) => sum + (f.records || 0), 0)

  // 生成分页按钮
  const getPageButtons = () => {
    const buttons: (number | string)[] = []
    const maxButtons = 7
    
    if (totalPages <= maxButtons) {
      for (let i = 1; i <= totalPages; i++) buttons.push(i)
    } else {
      if (previewPage <= 4) {
        for (let i = 1; i <= 5; i++) buttons.push(i)
        buttons.push('...')
        buttons.push(totalPages)
      } else if (previewPage >= totalPages - 3) {
        buttons.push(1)
        buttons.push('...')
        for (let i = totalPages - 4; i <= totalPages; i++) buttons.push(i)
      } else {
        buttons.push(1)
        buttons.push('...')
        for (let i = previewPage - 1; i <= previewPage + 1; i++) buttons.push(i)
        buttons.push('...')
        buttons.push(totalPages)
      }
    }
    return buttons
  }

  return (
    <div className="data-page">
      {/* 页面标题 */}
      <div className="page-header">
        <h1 className="page-title">数据管理</h1>
        <p className="page-description">查看、预览和管理爬取的数据文件</p>
      </div>

      {/* 数据保存路径提示 */}
      <div className="alert alert-info" style={{ marginBottom: '20px' }}>
        <strong>💡 数据保存位置</strong>
        <p style={{ margin: '8px 0 0 0', fontSize: '13px' }}>
          JSON/CSV/Excel 文件保存在项目目录的 <code>data/</code> 文件夹下<br/>
          数据库文件根据配置保存在 SQLite/MySQL/PostgreSQL 中
        </p>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '20px' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      {/* 平台筛选 */}
      <div className="platform-filter">
        {platforms.map(p => (
          <button
            key={p.id}
            className={`platform-filter-btn ${selectedPlatform === p.id ? 'active' : ''}`}
            onClick={() => setSelectedPlatform(p.id)}
          >
            <span>{p.icon}</span>
            {p.name}
          </button>
        ))}
      </div>

      {/* 统计信息 */}
      <div className="data-stats">
        <div className="data-stat-card">
          <Database className="data-stat-icon" />
          <div className="data-stat-info">
            <span className="data-stat-value">{filteredFiles.length}</span>
            <span className="data-stat-label">数据文件</span>
          </div>
        </div>
        <div className="data-stat-card">
          <FileJson className="data-stat-icon" />
          <div className="data-stat-info">
            <span className="data-stat-value">
              {totalRecords.toLocaleString()}
            </span>
            <span className="data-stat-label">总记录数</span>
          </div>
        </div>
        <div className="data-stat-card">
          <FolderOpen className="data-stat-icon" />
          <div className="data-stat-info">
            <span className="data-stat-value">
              {formatFileSize(totalSize)}
            </span>
            <span className="data-stat-label">存储占用</span>
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="data-toolbar">
        <div className="toolbar-left">
          <button className="btn btn-secondary" onClick={loadData} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? 'icon-spin' : ''} />
            刷新列表
          </button>
        </div>
        <div className="toolbar-right">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            自动刷新
          </label>
          <div className="toolbar-field">
            <label>间隔</label>
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
            >
              <option value={2000}>2s</option>
              <option value={5000}>5s</option>
              <option value={10000}>10s</option>
              <option value={30000}>30s</option>
            </select>
          </div>
        </div>
      </div>

      {/* 数据文件列表 */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Database size={20} />
            数据文件列表
          </h3>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {filteredFiles.length === 0 ? (
            <div className="data-empty">
              <AlertCircle size={48} className="empty-icon" />
              <p>暂无数据文件</p>
              <span>启动爬虫并将数据保存到文件后，将在此处显示</span>
              <p style={{ marginTop: '16px', fontSize: '13px', color: '#6b7280' }}>
                保存位置: <code>data/平台名称/json/</code>
              </p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>文件名</th>
                  <th>平台</th>
                  <th>类型</th>
                  <th>大小</th>
                  <th>记录数</th>
                  <th>修改时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredFiles.map((file) => (
                  <tr key={file.path}>
                    <td className="filename-cell">
                      {getFileIcon(file.name)}
                      <span title={file.path}>{file.name}</span>
                    </td>
                    <td>
                      <span className={`platform-badge ${file.platform}`}>
                        {file.platform.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className="type-badge">
                        {file.type === 'contents' ? '内容' : file.type === 'comments' ? '评论' : file.type === 'creators' ? '创作者' : '其他'}
                      </span>
                    </td>
                    <td>{file.sizeFormatted}</td>
                    <td>{file.records?.toLocaleString() || '-'}</td>
                    <td>{file.modified}</td>
                    <td>
                      <div className="action-btns">
                        <button 
                          className="action-btn preview"
                          onClick={() => handlePreview(file)}
                          title="预览"
                        >
                          <Eye size={16} />
                        </button>
                        <button 
                          className="action-btn download"
                          onClick={() => handleDownload(file.path)}
                          title="下载"
                        >
                          <Download size={16} />
                        </button>
                        <button 
                          className="action-btn delete"
                          onClick={() => handleDelete(file)}
                          title="删除"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 预览弹窗 */}
      {previewFile && (
        <div 
          className={`preview-modal-overlay ${isFullscreen ? 'fullscreen' : ''}`} 
          onClick={closePreview}
        >
          <div className="preview-modal" onClick={(e) => e.stopPropagation()}>
            {/* 弹窗头部 */}
            <div className="preview-modal-header">
              <h3>
                {getFileIcon(previewFile.name)}
                <span>{previewFile.name}</span>
                {previewData && (
                  <span className="preview-record-count">
                    共 {previewData.total.toLocaleString()} 条记录
                    {previewSearch && ` (搜索: "${previewSearch}")`}
                  </span>
                )}
              </h3>
              <div className="preview-header-actions">
                <button 
                  className="preview-header-btn"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  title={isFullscreen ? '退出全屏' : '全屏'}
                >
                  {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button className="preview-close-btn" onClick={closePreview}>
                  <X size={20} />
                </button>
              </div>
            </div>
            
            {/* 工具栏 */}
            <div className="preview-toolbar">
              {/* 搜索 */}
              <div className="preview-search">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="搜索数据..."
                  value={previewSearchInput}
                  onChange={(e) => setPreviewSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                {previewSearchInput && (
                  <button className="clear-search" onClick={clearSearch}>
                    <X size={14} />
                  </button>
                )}
                <button className="btn btn-primary btn-sm" onClick={handleSearch}>
                  搜索
                </button>
                {previewSearch && (
                  <span className="search-tag">
                    <Filter size={12} />
                    {previewSearch}
                  </span>
                )}
              </div>

              {/* 列选择器 */}
              <div className="preview-column-selector">
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowColumnSelector(!showColumnSelector)}
                >
                  <Columns size={16} />
                  列
                  {hiddenColumns.size > 0 && (
                    <span className="badge">{hiddenColumns.size}</span>
                  )}
                </button>
                {showColumnSelector && (
                  <div className="column-dropdown">
                    <div className="column-dropdown-header">
                      <span>显示列</span>
                      <button onClick={showAllColumns}>显示全部</button>
                    </div>
                    {previewData?.columns?.map(col => (
                      <label key={col} className="column-option">
                        <input
                          type="checkbox"
                          checked={!hiddenColumns.has(col)}
                          onChange={() => toggleColumn(col)}
                        />
                        <span>{col}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 每页显示 */}
              <div className="preview-page-size">
                <span>每页</span>
                <select 
                  value={previewPageSize} 
                  onChange={(e) => {
                    setPreviewPageSize(Number(e.target.value))
                    setPreviewPage(1)
                  }}
                >
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                  <option value={500}>500</option>
                </select>
                <span>条</span>
              </div>

              {/* 重置 */}
              <button 
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setPreviewPage(1)
                  setPreviewSearch('')
                  setPreviewSearchInput('')
                  setSort({ column: null, order: 'asc' })
                  setHiddenColumns(new Set())
                  resetColumnWidths()
                }}
                title="重置所有筛选和排序"
              >
                <RotateCcw size={16} />
              </button>
            </div>
            
            {/* 表格内容 */}
            <div className="preview-modal-body">
              {isPreviewLoading ? (
                <div className="preview-loading">
                  <RefreshCw size={32} className="icon-spin" />
                  <p>加载中...</p>
                </div>
              ) : previewData && previewData.data.length > 0 ? (
                <div className="preview-table-container">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th className="row-number-header">#</th>
                        {getVisibleColumns().map(col => (
                          <th 
                            key={col}
                            className="sortable-header"
                            style={{ width: columnWidths[col] || 'auto' }}
                          >
                            <div className="header-content">
                              <span 
                                className="header-text"
                                onClick={() => handleSort(col)}
                                title="点击排序"
                              >
                                {col}
                                {sort.column === col && (
                                  sort.order === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                                )}
                                {sort.column !== col && <ArrowUpDown size={14} className="sort-icon" />}
                              </span>
                              <div 
                                className="resize-handle"
                                onMouseDown={(e) => handleResizeStart(col, e)}
                              />
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.data.map((row, idx) => {
                        const actualIndex = (previewPage - 1) * previewPageSize + idx + 1
                        return (
                          <tr key={idx}>
                            <td className="row-number">{actualIndex}</td>
                            {getVisibleColumns().map(col => (
                              <td
                                key={col}
                                title={formatCellValue(row[col])}
                                style={{ width: columnWidths[col] || 'auto' }}
                              >
                                {formatCellPreview(row[col])}
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="preview-empty">
                  <Filter size={48} />
                  <p>{previewSearch ? '没有找到匹配的数据' : '暂无数据'}</p>
                  {previewSearch && (
                    <button className="btn btn-secondary" onClick={clearSearch}>
                      清除搜索
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 分页栏 */}
            {previewData && previewData.total > 0 && (
              <div className="preview-pagination-bar">
                <div className="pagination-info">
                  显示 {(previewPage - 1) * previewPageSize + 1} - {Math.min(previewPage * previewPageSize, previewData.total)} 条，
                  共 {previewData.total.toLocaleString()} 条
                </div>
                <div className="pagination-controls">
                  <button 
                    className="page-btn"
                    disabled={previewPage === 1}
                    onClick={() => goToPage(1)}
                    title="第一页"
                  >
                    <ChevronsLeft size={16} />
                  </button>
                  <button 
                    className="page-btn"
                    disabled={previewPage === 1}
                    onClick={() => goToPage(previewPage - 1)}
                    title="上一页"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  
                  {getPageButtons().map((btn, idx) => (
                    btn === '...' ? (
                      <span key={idx} className="page-ellipsis">...</span>
                    ) : (
                      <button
                        key={idx}
                        className={`page-btn ${previewPage === btn ? 'active' : ''}`}
                        onClick={() => goToPage(btn as number)}
                      >
                        {btn}
                      </button>
                    )
                  ))}
                  
                  <button 
                    className="page-btn"
                    disabled={previewPage === totalPages}
                    onClick={() => goToPage(previewPage + 1)}
                    title="下一页"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button 
                    className="page-btn"
                    disabled={previewPage === totalPages}
                    onClick={() => goToPage(totalPages)}
                    title="最后一页"
                  >
                    <ChevronsRight size={16} />
                  </button>
                </div>
                <div className="pagination-jump">
                  <span>跳至</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={previewPage}
                    onChange={(e) => {
                      const page = parseInt(e.target.value)
                      if (!isNaN(page)) goToPage(page)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const page = parseInt((e.target as HTMLInputElement).value)
                        if (!isNaN(page)) goToPage(page)
                      }
                    }}
                  />
                  <span>/{totalPages}页</span>
                </div>
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleDownload(previewFile!.path)}
                >
                  <Download size={16} />
                  下载完整文件
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default DataPage
