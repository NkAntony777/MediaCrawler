import { useState, useEffect } from 'react'
import { Settings, Shield, Database, Globe, Bell, Moon, Sun, RefreshCw, Save, CheckCircle2 } from 'lucide-react'
import { crawlerApi, CurrentConfig } from '../api/crawler'
import '../styles/SettingsPage.css'

const SettingsPage = () => {
  const [activeTab, setActiveTab] = useState('general')
  const [config, setConfig] = useState<CurrentConfig | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 获取当前配置
  const fetchConfig = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await crawlerApi.getCurrentConfig()
      setConfig(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取配置失败')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  // 更新配置
  const updateConfig = async (updates: Partial<CurrentConfig>) => {
    if (!config) return
    
    setIsLoading(true)
    setError(null)
    try {
      await crawlerApi.updateConfig({
        save_data_option: updates.save_data_option,
        enable_comments: updates.enable_comments,
        enable_sub_comments: updates.enable_sub_comments,
        comment_filter_mode: updates.comment_filter_mode,
        comment_filter_text: updates.comment_filter_text,
        headless: updates.headless,
      })
      setConfig({ ...config, ...updates })
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新配置失败')
    } finally {
      setIsLoading(false)
    }
  }

  const tabs = [
    { id: 'general', name: '通用设置', icon: Settings },
    { id: 'database', name: '数据库', icon: Database },
    { id: 'network', name: '网络代理', icon: Globe },
    { id: 'security', name: '安全', icon: Shield },
  ]

  if (!config) {
    return (
      <div className="settings-page">
        <div className="page-header">
          <h1 className="page-title">设置</h1>
          <p className="page-description">配置爬虫和Web UI的各项参数</p>
        </div>
        <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
          {error ? (
            <div style={{ color: '#ef4444' }}>
              <p>加载失败: {error}</p>
              <button className="btn btn-secondary" onClick={fetchConfig} style={{ marginTop: '16px' }}>
                <RefreshCw size={16} />
                重试
              </button>
            </div>
          ) : (
            <p>加载中...</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="settings-page">
      {/* 页面标题 */}
      <div className="page-header">
        <h1 className="page-title">设置</h1>
        <p className="page-description">配置爬虫和Web UI的各项参数</p>
      </div>

      {/* 保存成功提示 */}
      {saveSuccess && (
        <div className="alert alert-success" style={{ marginBottom: '20px' }}>
          <CheckCircle2 size={18} />
          <span>配置已保存</span>
        </div>
      )}

      {/* 错误提示 */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '20px' }}>
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="settings-container">
        {/* 侧边栏标签 */}
        <div className="settings-tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={18} />
              <span>{tab.name}</span>
            </button>
          ))}
        </div>

        {/* 设置内容 */}
        <div className="settings-content">
          {activeTab === 'general' && (
            <div className="settings-section">
              <h3>通用设置</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>数据保存格式</label>
                  <p>选择数据存储的方式</p>
                </div>
                <div className="setting-control">
                  <select 
                    className="form-select" 
                    style={{ width: '200px' }}
                    value={config.save_data_option}
                    onChange={(e) => updateConfig({ save_data_option: e.target.value })}
                    disabled={isLoading}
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

              <div className="setting-item">
                <div className="setting-info">
                  <label>爬取评论数据</label>
                  <p>是否爬取视频/帖子的评论</p>
                </div>
                <div className="setting-control">
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={config.enable_comments}
                      onChange={(e) => updateConfig({ enable_comments: e.target.checked })}
                      disabled={isLoading}
                    />
                    <span className="switch-slider"></span>
                  </label>
                </div>
              </div>

              {config.enable_comments && (
                <div className="setting-item">
                  <div className="setting-info">
                    <label>爬取二级回复</label>
                    <p>是否爬取评论的回复（子评论）</p>
                  </div>
                  <div className="setting-control">
                    <label className="switch">
                      <input 
                        type="checkbox" 
                        checked={config.enable_sub_comments}
                        onChange={(e) => updateConfig({ enable_sub_comments: e.target.checked })}
                        disabled={isLoading}
                      />
                      <span className="switch-slider"></span>
                    </label>
                  </div>
                </div>
              )}

              <div className="setting-item">
                <div className="setting-info">
                  <label>评论过滤模式</label>
                  <p>选择评论过滤的方式（B站专享）</p>
                </div>
                <div className="setting-control">
                  <select 
                    className="form-select" 
                    style={{ width: '250px' }}
                    value={config.comment_filter_mode}
                    onChange={(e) => updateConfig({ comment_filter_mode: e.target.value })}
                    disabled={isLoading || !config.enable_comments}
                  >
                    <option value="all">爬取所有评论</option>
                    <option value="image_only">仅爬取带图片的评论</option>
                    <option value="text_match">仅爬取包含特定文字的评论</option>
                  </select>
                </div>
              </div>

              {config.comment_filter_mode === 'text_match' && config.enable_comments && (
                <div className="setting-item">
                  <div className="setting-info">
                    <label>过滤关键词</label>
                    <p>多个关键词用逗号分隔</p>
                  </div>
                  <div className="setting-control">
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '250px' }}
                      value={config.comment_filter_text}
                      onChange={(e) => updateConfig({ comment_filter_text: e.target.value })}
                      placeholder="如：求资料,求链接"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              )}

              <div className="setting-item">
                <div className="setting-info">
                  <label>无头模式</label>
                  <p>不显示浏览器窗口（后台运行）</p>
                </div>
                <div className="setting-control">
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={config.headless}
                      onChange={(e) => updateConfig({ headless: e.target.checked })}
                      disabled={isLoading}
                    />
                    <span className="switch-slider"></span>
                  </label>
                </div>
              </div>

              <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
                <button 
                  className="btn btn-secondary"
                  onClick={fetchConfig}
                  disabled={isLoading}
                >
                  <RefreshCw size={16} className={isLoading ? 'icon-spin' : ''} />
                  刷新配置
                </button>
              </div>
            </div>
          )}

          {activeTab === 'database' && (
            <div className="settings-section">
              <h3>数据库设置</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>当前保存格式</label>
                  <p>当前数据保存的方式</p>
                </div>
                <div className="setting-control">
                  <span className="tag tag-primary" style={{ textTransform: 'uppercase' }}>
                    {config.save_data_option}
                  </span>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '20px' }}>
                <p className="form-hint" style={{ marginBottom: '12px' }}>
                  <strong>提示：</strong>数据保存位置
                </p>
                <ul style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.8' }}>
                  <li>JSON/CSV/Excel 文件保存在 <code>data/平台名称/格式/</code> 目录</li>
                  <li>SQLite 数据库保存在项目根目录</li>
                  <li>MySQL/PostgreSQL 需要单独配置连接信息</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'network' && (
            <div className="settings-section">
              <h3>网络代理设置</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>代理设置</label>
                  <p>代理配置需要在配置文件中修改</p>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '20px' }}>
                <p className="form-hint">
                  <strong>提示：</strong>代理配置位于 <code>config/base_config.py</code>
                </p>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="settings-section">
              <h3>安全设置</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>当前登录方式</label>
                  <p>爬虫使用的登录方式</p>
                </div>
                <div className="setting-control">
                  <span className="tag">
                    {config.login_type === 'qrcode' ? '二维码登录' : 
                     config.login_type === 'phone' ? '手机号登录' : 'Cookie登录'}
                  </span>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>无头模式</label>
                  <p>当前状态</p>
                </div>
                <div className="setting-control">
                  <span className={config.headless ? 'tag tag-success' : 'tag'}>
                    {config.headless ? '已开启' : '已关闭'}
                  </span>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '20px' }}>
                <p className="form-hint" style={{ marginBottom: '12px' }}>
                  <strong>说明：</strong>
                </p>
                <ul style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.8' }}>
                  <li>无头模式可以在后台运行浏览器，不显示窗口</li>
                  <li>某些平台可能检测无头模式，建议测试时使用普通模式</li>
                  <li>CDP模式可以提高反检测能力</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
