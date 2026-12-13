import { useCallback, useState } from 'react'
import { Activity, ChartNoAxesColumn, CircleHelp, ClipboardList, Crosshair, Flame,
  Gauge, History as HistoryIcon, ListChecks, LogOut, Menu, Moon, Radio, Settings as SettingsIcon, Sun
} from 'lucide-react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Recent, RobotState, Sensors, Status, Trend } from './components/Telemetry.jsx'
import { useRobot } from './hooks/useRobot.js'
import { Login } from './pages/Login.jsx'
import { Controls, EmergencyButton, Settings } from './pages/Controls.jsx'
import { History } from './pages/History.jsx'
import { errorMessage, formatDate } from './services/api.js'

const navigation = [
  ['/', 'Dashboard', Gauge], ['/control', 'Robot control', Crosshair],
  ['/live', 'Live sensors', Activity], ['/history', 'Sensor history', HistoryIcon],
  ['/incidents', 'Fire incidents', Flame], ['/commands', 'Command history', ListChecks],
  ['/logs', 'System logs', ClipboardList], ['/settings', 'Settings', SettingsIcon],
  ['/about', 'About project', CircleHelp]
]

function Dashboard({ model, light, notify, user }) {
  const metrics = [
    ['Readings stored', model.summary?.readings], ['Fire incidents', model.summary?.incidents],
    ['Active incidents', model.summary?.openIncidents], ['Commands logged', model.summary?.commands]
  ]
  return <div className="view">
    <section className="panel banner">
      <div className="flex items-center gap-4">
        <div className="emblem"><Radio size={25} /></div>
        <div><h2>Robot {model.status?.robotId ?? 'monitor'}</h2>
          <p className="muted">Last communication {formatDate(model.status?.lastSeenAt)} IST</p>
        </div>
      </div>
      <EmergencyButton model={model} notify={notify} user={user} />
    </section>
    <Sensors live={model.live} reading={model.readings[0]} />
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Trend readings={model.readings} light={light} />
      <RobotState model={model} />
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(([label, value]) => <article className="panel metric" key={label}>
        <span>{label}</span><strong>{value ?? '—'}</strong>
      </article>)}
    </div>
    <Recent incidents={model.incidents} commands={model.commands} />
  </div>
}

function About() {
  return <section className="panel about">
    <div className="section-heading"><ChartNoAxesColumn size={22} /><h2>Smart IoT fire-fighting robot</h2></div>
    <p>The system collects three directional flame-sensor readings and records incidents and command outcomes. Simulation lets the team test monitoring and controls before integrating the robot.</p>
    <p>Physical integration uses an Arduino Uno for onboard control and an ESP32 for communication. Pump, movement, and servo values on this dashboard describe reported commands.</p>
    <p>This educational prototype requires supervised testing and a physical power cutoff.</p>
  </section>
}

function Workspace({ session, logout, theme, toggleTheme, robotId }) {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState('')
  const model = useRobot(session.token, robotId, logout)
  const title = navigation.find(([path]) => path === location.pathname)?.[1] || 'Dashboard'
  const light = theme === 'light'
  const simulated = robotId === 'sim-001'
  const notify = (message) => setToast(typeof message === 'string' ? message : errorMessage(message))

  return <div className="shell">
    <aside className={'sidebar ' + (menuOpen ? 'sidebar-open' : '')}>
      <div className="brand"><span className="emblem"><Flame size={23} /></span><span>Fire Fighting<br />Robot</span></div>
      <nav aria-label="Main navigation">
        {navigation.map(([to, label, Icon]) => <NavLink end={to === '/'} key={to} to={to}
          onClick={() => setMenuOpen(false)}><Icon size={18} />{label}</NavLink>)}
      </nav>
      <div className="account">
        <div><strong>{session.user.username}</strong><small>{session.user.role}</small></div>
        <button className="icon-button" aria-label="Sign out" onClick={logout}><LogOut size={18} /></button>
      </div>
    </aside>
    <main className="workspace">
      <header className="topbar">
        <div className="flex items-center gap-3">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation" aria-expanded={menuOpen}><Menu size={20} /></button>
          <h1>{title}</h1>
        </div>
        <div className="top-actions">
          {simulated && <span className="simulation">Simulation mode</span>}
          <Status online={model.online}>{model.online ? 'Online' : 'Offline'}</Status>
          <button className="icon-button" onClick={toggleTheme} aria-label="Switch color theme">
            {light ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>
      <div className="content">
        {model.error && <p className="notice" role="alert">{model.error}</p>}
        {!model.loading && !model.connected && <p className="notice" role="status">Live connection unavailable. Reconnecting when the server is reachable.</p>}
        {model.loading && <div className="skeleton" aria-label="Loading dashboard data" />}
        <Routes>
          <Route path="/" element={<Dashboard {...{ model, light, notify }} user={session.user} />} />
          <Route path="/control" element={<Controls {...{ model, notify }} user={session.user} />} />
          <Route path="/live" element={<div className="view">
            <Sensors live={model.live} reading={model.readings[0]} />
            <Trend readings={model.readings} light={light} label="Recent flame sensor readings" />
          </div>} />
          <Route path="/history" element={<History key="sensors" view="sensors" {...{ model, light }} />} />
          <Route path="/incidents" element={<History key="incidents" view="incidents" model={model} />} />
          <Route path="/commands" element={<History key="commands" view="commands" model={model} />} />
          <Route path="/logs" element={<History key="logs" view="logs" model={model} />} />
          <Route path="/settings" element={<Settings {...{ model, notify, theme, toggleTheme }} user={session.user} />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {toast && <div className="toast" role="status"><span>{toast}</span>
        <button className="text-button" onClick={() => setToast('')}>Dismiss</button></div>}
    </main>
  </div>
}

export function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('robot-session')) } catch { return null }
  })
  const [theme, setTheme] = useState(() => localStorage.getItem('robot-theme') || 'dark')
  const [robotId, setRobotId] = useState('sim-001')
  const navigate = useNavigate()
  const logout = useCallback(() => {
    sessionStorage.removeItem('robot-session')
    setSession(null)
    navigate('/login', { replace: true })
  }, [navigate])
  const onLogin = (value) => {
    sessionStorage.setItem('robot-session', JSON.stringify(value))
    setSession(value)
    navigate('/', { replace: true })
  }
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    localStorage.setItem('robot-theme', next)
    setTheme(next)
  }

  return <div data-theme={theme} className="app">
    {session ? <>
      <label className="target-selector">Robot
        <select value={robotId} onChange={event => setRobotId(event.target.value)}>
          <option value="sim-001">Simulator</option><option value="001">Robot 001</option>
        </select>
      </label>
      <Workspace key={robotId} {...{ session, logout, theme, toggleTheme, robotId }} />
    </> : <Login onLogin={onLogin} />}
  </div>
}
