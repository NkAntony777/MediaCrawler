import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom'
import { 
  Play, 
  FileText, 
  Database, 
  Settings, 
  Github,
  Terminal,
  ScanText
} from 'lucide-react'
import CrawlerPage from './pages/CrawlerPage'
import LogsPage from './pages/LogsPage'
import DataPage from './pages/DataPage'
import SettingsPage from './pages/SettingsPage'
import OcrPage from './pages/OcrPage'
import OcrJobPage from './pages/OcrJobPage'
import './styles/App.css'

function App() {
  return (
    <Router>
      <div className="app">
        {/* 侧边栏 */}
        <aside className="sidebar">
          <div className="sidebar-header">
            <div className="logo">
              <Terminal className="logo-icon" />
              <span className="logo-text">MediaCrawler</span>
            </div>
            <span className="version">Pro v2.0</span>
          </div>
          
          <nav className="sidebar-nav">
            <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Play className="nav-icon" />
              <span>开始爬取</span>
            </NavLink>
            <NavLink to="/logs" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <FileText className="nav-icon" />
              <span>实时日志</span>
            </NavLink>
            <NavLink to="/data" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Database className="nav-icon" />
              <span>数据管理</span>
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Settings className="nav-icon" />
              <span>设置</span>
            </NavLink>
            <NavLink to="/ocr" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <ScanText className="nav-icon" />
              <span>八字 OCR</span>
            </NavLink>
          </nav>
          
          <div className="sidebar-footer">
            <a 
              href="https://github.com/NanmiCoder/MediaCrawler" 
              target="_blank" 
              rel="noopener noreferrer"
              className="github-link"
            >
              <Github className="github-icon" />
              <span>GitHub</span>
            </a>
          </div>
        </aside>

        {/* 主内容区 */}
        <main className="main-content">
          <Routes>
            <Route path="/" element={<CrawlerPage />} />
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/data" element={<DataPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/ocr" element={<OcrPage />} />
            <Route path="/ocr/job" element={<OcrJobPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App
