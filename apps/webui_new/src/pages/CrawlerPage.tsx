import { useState, useEffect, useCallback } from 'react'
import { 
  Play, 
  Square, 
  Pause,
  RotateCw,
  Search,
  FileText,
  User,
  Settings,
  Image,
  Filter,
  AlertCircle,
  CheckCircle2,
  Clock,
  Activity,
  Shield,
  Trash2,
  History
} from 'lucide-react'
import { 
  crawlerApi, 
  CrawlerStartRequest, 
  Platform, 
  LoginType,
  CrawlerType,
  SaveOption,
  CommentFilterMode,
  CrawlerStatusResponse,
  PLATFORMS 
} from '../api/crawler'
import '../styles/CrawlerPage.css'

const CrawlerPage = () => {
  const STORAGE_KEY = 'crawlerFormState'
  // API连接状态
  const [apiConnected, setApiConnected] = useState<boolean | null>(null)
  
  // 表单状态
  const [platform, setPlatform] = useState<Platform>('bili')
  const [loginType, setLoginType] = useState<LoginType>('qrcode')
  const [crawlerType, setCrawlerType] = useState<CrawlerType>('search')
  const [keywords, setKeywords] = useState('')
  const [specifiedIds, setSpecifiedIds] = useState('')
  const [creatorIds, setCreatorIds] = useState('')
  const [startPage, setStartPage] = useState(1)
  const [maxNotesCount, setMaxNotesCount] = useState(15)
  const [enableComments, setEnableComments] = useState(true)
  const [enableSubComments, setEnableSubComments] = useState(false)
  const [maxCommentsCountSinglenotes, setMaxCommentsCountSinglenotes] = useState(10)
  const [saveOption, setSaveOption] = useState<SaveOption>('json')
  const [cookies, setCookies] = useState('')
  const [headless, setHeadless] = useState(false)
  
  // 新增：评论过滤配置
  const [commentFilterMode, setCommentFilterMode] = useState<CommentFilterMode>('all')
  const [commentFilterText, setCommentFilterText] = useState('')
  
  // 新增：去重配置
  const [dedupMode, setDedupMode] = useState<'none' | 'strict' | 'incremental'>('strict')
  const [forceUpdate, setForceUpdate] = useState(false)
  const [duplicateCheck, setDuplicateCheck] = useState<{
    loading: boolean;
    result: {
      should_skip: boolean;
      message: string;
      history: any;
      dedup_stats: any;
    } | null;
  }>({ loading: false, result: null })
  
  // 运行状态
  const [status, setStatus] = useState<CrawlerStatusResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // 检查API连接
  const checkApiConnection = useCallback(async () => {
    try {
      const isConnected = await crawlerApi.checkHealth()
      setApiConnected(isConnected)
    } catch {
      setApiConnected(false)
    }
  }, [])

  // 获取状态
  const fetchStatus = useCallback(async () => {
    try {
      const newStatus = await crawlerApi.getStatus()
      setStatus(newStatus)
      setApiConnected(true)
    } catch (err) {
      console.error('获取状态失败:', err)
      setApiConnected(false)
    }
  }, [])

  // 定时刷新状态
  useEffect(() => {
    checkApiConnection()
    fetchStatus()
    const interval = setInterval(() => {
      checkApiConnection()
      fetchStatus()
    }, 3000)
    return () => clearInterval(interval)
  }, [fetchStatus, checkApiConnection])

  // 读取本地缓存的表单配置（优先于后端默认配置）
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        if (saved.platform) setPlatform(saved.platform)
        if (saved.loginType) setLoginType(saved.loginType)
        if (saved.crawlerType) setCrawlerType(saved.crawlerType)
        if (typeof saved.keywords === 'string') setKeywords(saved.keywords)
        if (typeof saved.specifiedIds === 'string') setSpecifiedIds(saved.specifiedIds)
        if (typeof saved.creatorIds === 'string') setCreatorIds(saved.creatorIds)
        if (typeof saved.startPage === 'number') setStartPage(saved.startPage)
        if (typeof saved.enableComments === 'boolean') setEnableComments(saved.enableComments)
        if (typeof saved.enableSubComments === 'boolean') setEnableSubComments(saved.enableSubComments)
        if (typeof saved.maxNotesCount === 'number') setMaxNotesCount(saved.maxNotesCount)
        if (typeof saved.maxCommentsCountSinglenotes === 'number') setMaxCommentsCountSinglenotes(saved.maxCommentsCountSinglenotes)
        if (saved.saveOption) setSaveOption(saved.saveOption)
        if (typeof saved.headless === 'boolean') setHeadless(saved.headless)
        if (saved.commentFilterMode) setCommentFilterMode(saved.commentFilterMode)
        if (typeof saved.commentFilterText === 'string') setCommentFilterText(saved.commentFilterText)
        if (saved.dedupMode) setDedupMode(saved.dedupMode)
        if (typeof saved.forceUpdate === 'boolean') setForceUpdate(saved.forceUpdate)
        return
      }
    } catch (err) {
      console.warn('读取本地配置失败:', err)
    }

    // 如果本地没有缓存，则读取后端当前配置
    crawlerApi.getCurrentConfig()
      .then((cfg) => {
        if (cfg.platform) setPlatform(cfg.platform as Platform)
        if (cfg.login_type) setLoginType(cfg.login_type as LoginType)
        if (cfg.crawler_type) setCrawlerType(cfg.crawler_type as CrawlerType)
        if (cfg.save_data_option) setSaveOption(cfg.save_data_option as SaveOption)
        if (typeof cfg.enable_comments === 'boolean') setEnableComments(cfg.enable_comments)
        if (typeof cfg.enable_sub_comments === 'boolean') setEnableSubComments(cfg.enable_sub_comments)
        if (typeof cfg.max_notes_count === 'number') setMaxNotesCount(cfg.max_notes_count)
        if (typeof cfg.max_comments_count_singlenotes === 'number') setMaxCommentsCountSinglenotes(cfg.max_comments_count_singlenotes)
        if (cfg.comment_filter_mode) setCommentFilterMode(cfg.comment_filter_mode as CommentFilterMode)
        if (typeof cfg.comment_filter_text === 'string') setCommentFilterText(cfg.comment_filter_text)
        if (typeof cfg.headless === 'boolean') setHeadless(cfg.headless)
      })
      .catch((err) => {
        console.warn('获取后端配置失败:', err)
      })
  }, [])

  // 持久化表单配置（不保存Cookie）
  useEffect(() => {
    const payload = {
      platform,
      loginType,
      crawlerType,
      keywords,
      specifiedIds,
      creatorIds,
      startPage,
      maxNotesCount,
      enableComments,
      enableSubComments,
      maxCommentsCountSinglenotes,
      saveOption,
      headless,
      commentFilterMode,
      commentFilterText,
      dedupMode,
      forceUpdate,
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch (err) {
      console.warn('保存本地配置失败:', err)
    }
  }, [
    platform,
    loginType,
    crawlerType,
    keywords,
    specifiedIds,
    creatorIds,
    startPage,
    maxNotesCount,
    enableComments,
    enableSubComments,
    maxCommentsCountSinglenotes,
    saveOption,
    headless,
    commentFilterMode,
    commentFilterText,
    dedupMode,
    forceUpdate,
  ])

  // 检查关键词是否重复
  const checkKeywordDuplicate = async () => {
    if (!keywords.trim() || crawlerType !== 'search') return
    
    setDuplicateCheck({ loading: true, result: null })
    try {
      const firstKeyword = keywords.split(',')[0].trim()
      const result = await crawlerApi.checkDuplicate(platform, firstKeyword, dedupMode, forceUpdate)
      setDuplicateCheck({ loading: false, result })
    } catch (err) {
      console.error('检查重复失败:', err)
      setDuplicateCheck({ loading: false, result: null })
    }
  }
  
  // 清除去重缓存
  const handleClearDedupCache = async () => {
    if (!confirm('确定要清除去重缓存吗？这将导致下次爬取时无法跳过已存在的内容。')) {
      return
    }
    try {
      await crawlerApi.clearDedupCache(platform)
      setSuccess('去重缓存已清除')
      setDuplicateCheck({ loading: false, result: null })
    } catch (err) {
      setError(err instanceof Error ? err.message : '清除缓存失败')
    }
  }

  // 启动爬虫
  const handleStart = async () => {
    setIsLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const request: CrawlerStartRequest = {
        platform,
        login_type: loginType,
        crawler_type: crawlerType,
        start_page: startPage,
        max_notes_count: maxNotesCount,
        enable_comments: enableComments,
        enable_sub_comments: enableSubComments,
        max_comments_count_singlenotes: maxCommentsCountSinglenotes,
        save_option: saveOption,
        headless,
        comment_filter_mode: commentFilterMode,
        comment_filter_text: commentFilterText,
        dedup_mode: dedupMode,
        force_update: forceUpdate,
      }

      if (crawlerType === 'search') {
        request.keywords = keywords
      } else if (crawlerType === 'detail') {
        request.specified_ids = specifiedIds
      } else if (crawlerType === 'creator') {
        request.creator_ids = creatorIds
      }

      if (cookies.trim()) {
        request.cookies = cookies
      }

      await crawlerApi.start(request)
      setSuccess('爬虫启动成功！')
      fetchStatus()
    } catch (err) {
      setError(err instanceof Error ? err.message : '启动失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 停止爬虫
  const handleStop = async () => {
    setIsLoading(true)
    try {
      await crawlerApi.stop()
      setSuccess('爬虫已停止')
      fetchStatus()
    } catch (err) {
      setError(err instanceof Error ? err.message : '停止失败')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePause = async () => {
    setIsLoading(true)
    try {
      await crawlerApi.pause()
      setSuccess('爬虫已暂停')
      fetchStatus()
    } catch (err) {
      setError(err instanceof Error ? err.message : '暂停失败')
    } finally {
      setIsLoading(false)
    }
  }

  const handleResume = async () => {
    setIsLoading(true)
    try {
      await crawlerApi.resume()
      setSuccess('爬虫已恢复')
      fetchStatus()
    } catch (err) {
      setError(err instanceof Error ? err.message : '恢复失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 获取当前平台配置
  const currentPlatform = PLATFORMS.find(p => p.id === platform)
  const supportedModes = currentPlatform?.supportedModes || []

  // 状态显示
  const getStatusDisplay = () => {
    switch (status?.status) {
      case 'running':
        return { icon: <Activity className="status-icon running" />, text: '运行中', class: 'status-running' }
      case 'paused':
        return { icon: <Pause className="status-icon stopping" />, text: '已暂停', class: 'status-stopping' }
      case 'stopping':
        return { icon: <Clock className="status-icon stopping" />, text: '停止中', class: 'status-stopping' }
      case 'error':
        return { icon: <AlertCircle className="status-icon error" />, text: '错误', class: 'status-error' }
      default:
        return { icon: <CheckCircle2 className="status-icon idle" />, text: '空闲', class: 'status-idle' }
    }
  }

  const statusDisplay = getStatusDisplay()
  const isRunning = status?.status === 'running'
  const isPaused = status?.status === 'paused'

  return (
    <div className="crawler-page">
      {/* 页面标题 */}
      <div className="page-header">
        <h1 className="page-title">爬虫控制中心</h1>
        <p className="page-description">配置并启动爬虫任务，支持多平台数据采集</p>
      </div>

      {/* API连接错误提示 */}
      {apiConnected === false && (
        <div className="alert alert-error" style={{ marginBottom: '24px' }}>
          <AlertCircle size={18} />
          <div style={{ flex: 1 }}>
            <strong>无法连接到后端API服务</strong>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px' }}>
              请确保后端API已启动：运行 <code>start_api.bat</code> 或 <code>python -m uvicorn api.main:app --port 8080</code>
            </p>
          </div>
        </div>
      )}

      {/* 状态卡片 --}
      <div className="status-cards">
        <div className="status-card">
          <div className={`status-card-icon ${statusDisplay.class.replace('status-', '')}`}>
            {statusDisplay.icon}
          </div>
          <div className="status-card-value">{statusDisplay.text}</div>
          <div className="status-card-label">当前状态</div>
        </div>
        
        <div className="status-card">
          <div className="status-card-icon blue">
            <span className="platform-icon">{currentPlatform?.icon}</span>
          </div>
          <div className="status-card-value">{currentPlatform?.name || '未选择'}</div>
          <div className="status-card-label">当前平台</div>
        </div>
        
        <div className="status-card">
          <div className="status-card-icon yellow">
            <Settings size={24} />
          </div>
          <div className="status-card-value">
            {crawlerType === 'search' ? '搜索' : crawlerType === 'detail' ? '详情' : '创作者'}
          </div>
          <div className="status-card-label">爬取模式</div>
        </div>
        
        <div className="status-card">
          <div className="status-card-icon green">
            <FileText size={24} />
          </div>
          <div className="status-card-value" style={{ fontSize: '14px' }}>
            {saveOption.toUpperCase()}
          </div>
          <div className="status-card-label">保存格式</div>
        </div>
      </div>

      {/* 消息提示 */}
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess(null)}>×</button>
        </div>
      )}

      {/* 配置表单 */}
      <div className="crawler-form-container">
        {/* 基本配置 */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Settings size={20} />
              基本配置
            </h3>
          </div>
          <div className="card-body">
            <div className="grid grid-2">
              {/* 平台选择 */}
              <div className="form-group">
                <label className="form-label">目标平台</label>
                <select 
                  className="form-select"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                  disabled={isRunning}
                >
                  {PLATFORMS.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.icon} {p.name}
                    </option>
                  ))}
                </select>
                <p className="form-hint">{currentPlatform?.description}</p>
              </div>

              {/* 爬取类型 */}
              <div className="form-group">
                <label className="form-label">爬取类型</label>
                <select 
                  className="form-select"
                  value={crawlerType}
                  onChange={(e) => setCrawlerType(e.target.value as CrawlerType)}
                  disabled={isRunning}
                >
                  {supportedModes.includes('search') && (
                    <option value="search">🔍 关键词搜索</option>
                  )}
                  {supportedModes.includes('detail') && (
                    <option value="detail">📄 指定内容详情</option>
                  )}
                  {supportedModes.includes('creator') && (
                    <option value="creator">👤 创作者主页</option>
                  )}
                </select>
              </div>

              {/* 登录方式 */}
              <div className="form-group">
                <label className="form-label">登录方式</label>
                <select 
                  className="form-select"
                  value={loginType}
                  onChange={(e) => setLoginType(e.target.value as LoginType)}
                  disabled={isRunning}
                >
                  <option value="qrcode">📱 二维码登录</option>
                  <option value="phone">📞 手机号登录</option>
                  <option value="cookie">🍪 Cookie登录</option>
                </select>
              </div>

              {/* 数据保存格式 */}
              <div className="form-group">
                <label className="form-label">数据保存格式</label>
                <select 
                  className="form-select"
                  value={saveOption}
                  onChange={(e) => setSaveOption(e.target.value as SaveOption)}
                  disabled={isRunning}
                >
                  <option value="json">JSON 文件</option>
                  <option value="csv">CSV 文件</option>
                  <option value="excel">Excel 文件</option>
                  <option value="sqlite">SQLite 数据库</option>
                  <option value="db">MySQL 数据库</option>
                  <option value="postgres">PostgreSQL 数据库</option>
                  <option value="mongodb">MongoDB 数据库</option>
                </select>
              </div>
            </div>

            {/* 动态显示输入框 */}
            <div className="dynamic-inputs" style={{ marginTop: '20px' }}>
              {crawlerType === 'search' && (
                <div className="form-group">
                  <label className="form-label">
                    <Search size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                    搜索关键词
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="输入关键词，多个用逗号分隔，如：编程,Python,爬虫"
                    disabled={isRunning}
                  />
                  <p className="form-hint">多个关键词用英文逗号分隔</p>
                </div>
              )}

              {crawlerType === 'detail' && (
                <div className="form-group">
                  <label className="form-label">
                    <FileText size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                    内容ID列表
                  </label>
                  <textarea
                    className="form-textarea"
                    value={specifiedIds}
                    onChange={(e) => setSpecifiedIds(e.target.value)}
                    placeholder="输入视频/帖子ID或URL，多个用逗号分隔"
                    disabled={isRunning}
                  />
                  <p className="form-hint">支持ID或完整URL，多个用逗号分隔</p>
                </div>
              )}

              {crawlerType === 'creator' && (
                <div className="form-group">
                  <label className="form-label">
                    <User size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                    创作者ID列表
                  </label>
                  <textarea
                    className="form-textarea"
                    value={creatorIds}
                    onChange={(e) => setCreatorIds(e.target.value)}
                    placeholder="输入创作者ID或主页URL，多个用逗号分隔"
                    disabled={isRunning}
                  />
                  <p className="form-hint">支持ID或完整URL，多个用逗号分隔</p>
                </div>
              )}
            </div>

            {/* 抓取范围配置 */}
            <div className="grid grid-2" style={{ marginTop: '16px' }}>
              <div className="form-group">
                <label className="form-label">起始页</label>
                <input
                  type="number"
                  className="form-input"
                  min={1}
                  value={startPage}
                  onChange={(e) => setStartPage(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  disabled={isRunning}
                />
                <p className="form-hint">从第几页开始爬取</p>
              </div>
              {crawlerType === 'search' && (
                <div className="form-group">
                  <label className="form-label">最大抓取数量</label>
                  <input
                    type="number"
                    className="form-input"
                    min={0}
                    value={maxNotesCount}
                    onChange={(e) => setMaxNotesCount(Math.max(0, parseInt(e.target.value || '0', 10)))}
                    disabled={isRunning}
                  />
                  <p className="form-hint">0 表示不设上限（一直爬到没有结果）</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 评论配置 */}
        <div className="card" style={{ marginTop: '24px' }}>
          <div className="card-header">
            <h3 className="card-title">
              <FileText size={20} />
              评论配置
            </h3>
          </div>
          <div className="card-body">
            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={enableComments}
                  onChange={(e) => setEnableComments(e.target.checked)}
                  disabled={isRunning}
                />
                <span>爬取评论数据</span>
              </label>
              
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={enableSubComments}
                  onChange={(e) => setEnableSubComments(e.target.checked)}
                  disabled={isRunning || !enableComments}
                />
                <span>爬取二级回复</span>
              </label>
              
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={headless}
                  onChange={(e) => setHeadless(e.target.checked)}
                  disabled={isRunning}
                />
                <span>无头模式（不显示浏览器）</span>
              </label>
            </div>

            {enableComments && (
              <div className="grid grid-2" style={{ marginTop: '12px' }}>
                <div className="form-group">
                  <label className="form-label">单视频评论上限</label>
                  <input
                    type="number"
                    className="form-input"
                    min={0}
                    value={maxCommentsCountSinglenotes}
                    onChange={(e) => setMaxCommentsCountSinglenotes(Math.max(0, parseInt(e.target.value || '0', 10)))}
                    disabled={isRunning}
                  />
                  <p className="form-hint">0 表示不设上限（仅 B 站已适配）</p>
                </div>
              </div>
            )}

            {/* 评论过滤配置 - 仅在Bilibili和开启评论时显示 */}
            {enableComments && platform === 'bili' && (
              <div className="comment-filter-section" style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--border-color)' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Filter size={16} />
                  评论过滤配置
                  <span className="tag tag-primary">B站专享</span>
                </h4>
                
                <div className="grid grid-2">
                  <div className="form-group">
                    <label className="form-label">过滤模式</label>
                    <select 
                      className="form-select"
                      value={commentFilterMode}
                      onChange={(e) => setCommentFilterMode(e.target.value as CommentFilterMode)}
                      disabled={isRunning}
                    >
                      <option value="all">📋 爬取所有评论</option>
                      <option value="image_only">
                        🖼️ 仅爬取带图片的评论
                      </option>
                      <option value="text_match">
                        🔤 仅爬取包含特定文字的评论
                      </option>
                    </select>
                    <p className="form-hint">
                      {commentFilterMode === 'all' && '不过滤，保存所有评论数据'}
                      {commentFilterMode === 'image_only' && '只保存包含图片的评论，适合收集截图'}
                      {commentFilterMode === 'text_match' && '只保存包含指定关键词的评论'}
                    </p>
                  </div>

                  {commentFilterMode === 'text_match' && (
                    <div className="form-group animate-fade-in">
                      <label className="form-label">
                        过滤关键词
                        <span className="optional">多个用逗号分隔</span>
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        value={commentFilterText}
                        onChange={(e) => setCommentFilterText(e.target.value)}
                        placeholder="如：求资料,求链接,需要代码"
                        disabled={isRunning}
                      />
                      <p className="form-hint">评论包含任一关键词时才会被保存</p>
                    </div>
                  )}

                  {commentFilterMode === 'image_only' && (
                    <div className="form-group" style={{ display: 'flex', alignItems: 'center' }}>
                      <div className="info-box" style={{ 
                        background: 'var(--primary-light)', 
                        padding: '12px 16px', 
                        borderRadius: 'var(--radius-md)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        color: 'var(--primary-color)'
                      }}>
                        <Image size={20} />
                        <span style={{ fontSize: '13px' }}>
                          将自动提取评论中的图片URL并保存到 pictures 字段
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 去重与增量爬取配置 */}
            <div className="dedup-section" style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shield size={16} />
                去重与增量爬取
              </h4>
              
              <div className="grid grid-2">
                <div className="form-group">
                  <label className="form-label">去重模式</label>
                  <select 
                    className="form-select"
                    value={dedupMode}
                    onChange={(e) => {
                      setDedupMode(e.target.value as 'none' | 'strict' | 'incremental')
                      setDuplicateCheck({ loading: false, result: null })
                    }}
                    disabled={isRunning}
                  >
                    <option value="strict">
                      🛡️ 严格去重（推荐）
                    </option>
                    <option value="incremental">
                      📈 增量模式
                    </option>
                    <option value="none">
                      ⚠️ 不去重（会重复）
                    </option>
                  </select>
                  <p className="form-hint">
                    {dedupMode === 'strict' && '自动跳过已存在的内容ID，避免重复数据'}
                    {dedupMode === 'incremental' && '基于发布时间，只爬取上次之后的新内容'}
                    {dedupMode === 'none' && '不检查重复，每次爬取都保存所有内容'}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    重复检测
                    {duplicateCheck.result?.should_skip ? (
                      <span className="tag tag-error">已重复</span>
                    ) : duplicateCheck.result ? (
                      <span className="tag tag-success">可爬取</span>
                    ) : null}
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      className="btn btn-secondary"
                      onClick={checkKeywordDuplicate}
                      disabled={isRunning || !keywords.trim() || crawlerType !== 'search' || duplicateCheck.loading}
                      style={{ flex: 1 }}
                    >
                      {duplicateCheck.loading ? (
                        <><RotateCw size={16} className="icon-spin" /> 检测中...</>
                      ) : (
                        <><Search size={16} /> 检查关键词</>
                      )}
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={handleClearDedupCache}
                      disabled={isRunning}
                      title="清除去重缓存"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <p className="form-hint">
                    {crawlerType !== 'search' ? '仅搜索模式支持关键词检测' : 
                     duplicateCheck.result?.should_skip ? (
                       <span style={{ color: 'var(--error-color)' }}>
                         ⚠️ {duplicateCheck.result.message}
                       </span>
                     ) : duplicateCheck.result ? (
                       <span style={{ color: 'var(--success-color)' }}>
                         ✓ {duplicateCheck.result.message}
                       </span>
                     ) : '检测该关键词是否已在24小时内爬取过'}
                  </p>
                </div>

                {/* 强制更新选项 */}
                <div className="form-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={forceUpdate}
                      onChange={(e) => setForceUpdate(e.target.checked)}
                      disabled={isRunning}
                    />
                    <span>强制更新（忽略去重）</span>
                  </label>
                  <p className="form-hint">开启后将重新爬取已存在的内容，覆盖旧数据</p>
                </div>

                {/* 去重统计 */}
                {duplicateCheck.result?.dedup_stats && (
                  <div className="form-group">
                    <div className="info-box" style={{ 
                      background: 'var(--bg-secondary)', 
                      padding: '12px 16px', 
                      borderRadius: 'var(--radius-md)',
                      fontSize: '13px'
                    }}>
                      <div style={{ fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <History size={14} />
                        已记录数据
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', color: 'var(--text-secondary)' }}>
                        <div>内容: {duplicateCheck.result.dedup_stats.item_types?.contents?.toLocaleString() || 0}</div>
                        <div>评论: {duplicateCheck.result.dedup_stats.item_types?.comments?.toLocaleString() || 0}</div>
                        <div>创作者: {duplicateCheck.result.dedup_stats.item_types?.creators?.toLocaleString() || 0}</div>
                      </div>
                      {duplicateCheck.result.history && (
                        <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-color)', fontSize: '12px' }}>
                          上次搜索: {new Date(duplicateCheck.result.history.last_search).toLocaleString()}<br/>
                          已爬取次数: {duplicateCheck.result.history.search_count} 次
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Cookie输入 */}
            <div className="form-group" style={{ marginTop: '20px' }}>
              <label className="form-label">
                Cookie
                <span className="optional">可选</span>
              </label>
              <textarea
                className="form-textarea"
                value={cookies}
                onChange={(e) => setCookies(e.target.value)}
                placeholder="如需Cookie登录，请在此处粘贴Cookie值"
                disabled={isRunning}
                style={{ minHeight: '60px', fontSize: '12px', fontFamily: 'monospace' }}
              />
            </div>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="action-buttons">
          {isRunning ? (
            <>
              <button
                className="btn btn-secondary btn-large"
                onClick={handlePause}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="icon-spin" size={20} />
                    暂停中...
                  </>
                ) : (
                  <>
                    <Pause size={20} />
                    暂停爬虫
                  </>
                )}
              </button>
              <button
                className="btn btn-danger btn-large"
                onClick={handleStop}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="icon-spin" size={20} />
                    停止中...
                  </>
                ) : (
                  <>
                    <Square size={20} />
                    停止爬虫
                  </>
                )}
              </button>
            </>
          ) : isPaused ? (
            <>
              <button
                className="btn btn-primary btn-large"
                onClick={handleResume}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="icon-spin" size={20} />
                    恢复中...
                  </>
                ) : (
                  <>
                    <Play size={20} />
                    继续爬虫
                  </>
                )}
              </button>
              <button
                className="btn btn-danger btn-large"
                onClick={handleStop}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="icon-spin" size={20} />
                    停止中...
                  </>
                ) : (
                  <>
                    <Square size={20} />
                    停止爬虫
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              className="btn btn-primary btn-large"
              onClick={handleStart}
              disabled={isLoading || (crawlerType === 'search' && !keywords.trim())}
            >
              {isLoading ? (
                <>
                  <RotateCw className="icon-spin" size={20} />
                  启动中...
                </>
              ) : (
                <>
                  <Play size={20} />
                  启动爬虫
                </>
              )}
            </button>
          )}
          
          <button
            className="btn btn-secondary"
            onClick={fetchStatus}
            disabled={isLoading}
          >
            <RotateCw size={18} />
            刷新状态
          </button>
        </div>
      </div>
    </div>
  )
}

export default CrawlerPage
