import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, CalendarDays, ChevronLeft, Inbox, Camera, LayoutDashboard,
  Lightbulb, Menu, MessageCircleHeart, Moon, Settings, Sparkles, Sun, Users, WandSparkles, X
} from 'lucide-react'
import api from './services/api'
import { WorkspaceContext } from './context/WorkspaceContext'
import { ToastProvider } from './components/ToastProvider'

const LandingPage = lazy(() => import('./pages/LandingPage'))
const ConnectPage = lazy(() => import('./pages/LandingPage').then(module => ({ default: module.ConnectPage })))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ContentStudio = lazy(() => import('./pages/ContentStudio'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const InboxPage = lazy(() => import('./pages/InboxPage'))
const LeadsPage = lazy(() => import('./pages/LeadsPage'))
const SimplePage = lazy(() => import('./pages/SimplePage'))
const SentimentPage = lazy(() => import('./pages/SentimentPage'))
const AutomationPage = lazy(() => import('./pages/AutomationPage'))
const AssistantPage = lazy(() => import('./pages/AssistantPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))

function Layout() {
  const mainRef = useRef(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(localStorage.getItem('instaflow_sidebar_collapsed') === 'true')
  const [theme, setTheme] = useState(() => localStorage.getItem('instaflow-theme') || 'dark')
  const [accounts, setAccounts] = useState([])
  const [accountId, setAccountId] = useState(localStorage.getItem('instaflow_account_id') || '')
  const navigate = useNavigate()
  const location = useLocation()
  const currentWorkspacePath = location.pathname.startsWith('/workspace')
    ? location.pathname
    : `/workspace${location.pathname}`
  const navGroups = [
    ['WORKSPACE', [
      ['/workspace', 'Dashboard', LayoutDashboard],
      ['/workspace/studio', 'Content Studio', WandSparkles],
      ['/workspace/calendar', 'Calendar', CalendarDays],
    ]],
    ['CUSTOMERS', [
      ['/workspace/inbox', 'Customer Inbox', Inbox],
      ['/workspace/sentiment', 'Sentiment', MessageCircleHeart],
      ['/workspace/leads', 'Lead CRM', Users],
    ]],
    ['INTELLIGENCE', [
      ['/workspace/assistant', 'AI Assistant', Sparkles],
      ['/workspace/quality', 'Post Quality', Lightbulb],
      ['/workspace/automation', 'Automation', BarChart3],
      ['/workspace/reports', 'Reports', BarChart3],
    ]]
  ]

  useEffect(() => {
    localStorage.setItem('instaflow-theme', theme)
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    const main = mainRef.current
    if (!main) return undefined
    let frame = 0
    const followPointer = event => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const bounds = main.getBoundingClientRect()
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 18
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 14
        main.style.setProperty('--pointer-x', `${x.toFixed(1)}px`)
        main.style.setProperty('--pointer-y', `${y.toFixed(1)}px`)
      })
    }
    main.addEventListener('pointermove', followPointer, { passive: true })
    return () => {
      main.removeEventListener('pointermove', followPointer)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    api.get('/accounts').then(response => {
      setAccounts(response.data)
      const saved = localStorage.getItem('instaflow_account_id')
      if (saved && response.data.some(account => String(account.id) === saved)) {
        setAccountId(saved)
      } else if (response.data[0]) {
        setAccountId(String(response.data[0].id))
        localStorage.setItem('instaflow_account_id', String(response.data[0].id))
      }
    }).catch(() => setAccounts([]))
  }, [])

  function toggleSidebar() {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('instaflow_sidebar_collapsed', String(next))
  }

  function chooseAccount(value) {
    setAccountId(value)
    localStorage.setItem('instaflow_account_id', value)
  }

  return (
    <WorkspaceContext.Provider value={{ accounts, accountId, setAccountId: chooseAccount }}>
    <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-head">
          <div className="brand-mark small"><Camera size={19} /></div>
          <strong>InstaFlow <span>AI</span></strong>
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>
        <button className="sidebar-toggle" onClick={toggleSidebar} title={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
          <ChevronLeft size={16} />
        </button>
        <nav className="sidebar-nav">
          {navGroups.map(([group, items]) => (
            <section className="nav-group" key={group}>
              <span className="nav-group-label">{group}</span>
              {items.map(([path, label, Icon]) => (
                <a key={path} href={path} title={collapsed ? label : undefined} onClick={(e) => { e.preventDefault(); navigate(path); setSidebarOpen(false) }} className={currentWorkspacePath === path ? 'active' : ''}>
                  <Icon size={18} /><span>{label}</span>
                </a>
              ))}
            </section>
          ))}
        </nav>
        <a href="/workspace/settings" title={collapsed ? 'Settings' : undefined} onClick={(e) => { e.preventDefault(); navigate('/workspace/settings'); setSidebarOpen(false) }} className="settings-link"><Settings size={18} /><span>Settings</span></a>
      </aside>
      {sidebarOpen && <button className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}
      <main ref={mainRef}>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
          <label className="account-switcher"><Camera size={16} /><select aria-label="Choose Instagram account" value={accountId} onChange={event => chooseAccount(event.target.value)}><option value="">No account connected</option>{accounts.map(account => <option value={account.id} key={account.id}>@{account.username} · {account.status === 'demo' ? 'Demo' : 'Connected'}</option>)}</select></label>
          <button className="icon-button workspace-theme-toggle" type="button" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="primary-button compact" onClick={() => navigate('/workspace/studio')}>Create post</button>
        </header>
        <div className="page-content">
          <Suspense fallback={<div className="page-loading" role="status">Loading workspace…</div>}>
            <Routes>
              <Route path="/workspace" element={<Dashboard />} />
              <Route path="/workspace/studio" element={<ContentStudio />} />
              <Route path="/workspace/calendar" element={<CalendarPage />} />
              <Route path="/workspace/inbox" element={<InboxPage />} />
              <Route path="/workspace/leads" element={<LeadsPage />} />
              <Route path="/workspace/sentiment" element={<SentimentPage />} />
              <Route path="/workspace/assistant" element={<AssistantPage />} />
              <Route path="/workspace/quality" element={<SimplePage title="Post Quality Checker" kind="quality" />} />
              <Route path="/workspace/automation" element={<AutomationPage />} />
              <Route path="/workspace/reports" element={<ReportsPage />} />
              <Route path="/workspace/settings" element={<SimplePage title="Settings" kind="settings" />} />
              <Route path="/studio" element={<ContentStudio />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/inbox" element={<InboxPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/sentiment" element={<SentimentPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/quality" element={<SimplePage title="Post Quality Checker" kind="quality" />} />
              <Route path="/automation" element={<AutomationPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SimplePage title="Settings" kind="settings" />} />
              <Route path="*" element={<Navigate to="/workspace" replace />} />
            </Routes>
          </Suspense>
        </div>
      </main>
    </div>
    </WorkspaceContext.Provider>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<div className="landing-loading" role="status">Loading InstaFlow…</div>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/connect" element={<ConnectPage />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/*" element={<Layout />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  )
}
