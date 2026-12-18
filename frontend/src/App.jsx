import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChartNoAxesColumn, Flame, LogOut, Menu, Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AquaShield } from './components/AquaShield.jsx'
import { Brand, RobotStage, Welcome } from './components/Cinematic.jsx'
import { AnimatedHeading, AnimatedValue, LoadingSkeleton, NavUnderline, PageTransition, RouteContent, useMotionVisible, useStagger } from './components/Motion.jsx'
import { Recent, RobotState, Status, Trend } from './components/Telemetry.jsx'
import { useFireSiren } from './hooks/useFireSiren.js'
import { useRobot } from './hooks/useRobot.js'
import { Login } from './pages/Login.jsx'
import { Controls, EmergencyButton, Settings } from './pages/Controls.jsx'
import { History } from './pages/History.jsx'
import { errorMessage, formatDate } from './services/api.js'

const navigation = [
  ['/', 'Overview'], ['/control', 'Control'], ['/live', 'Sensors', '/history', 'Sensor history'],
  ['/incidents', 'Incidents'], ['/logs', 'Activity', '/commands', 'Command history'],
  ['/settings', 'Settings', '/about', 'About project']
]
const titles = {
  '/': 'Overview', '/control': 'Robot control', '/live': 'Flame sensors', '/history': 'Sensor history',
  '/incidents': 'Fire incidents', '/logs': 'Activity log', '/commands': 'Command history',
  '/settings': 'Settings', '/about': 'About project'
}

function Dashboard({ model, light, robotId }) {
  const metricsGroup = useRef(null)
  useStagger(metricsGroup)
  const robot = model.status
  const metrics = [
    ['Readings stored', model.summary?.readings], ['Fire incidents', model.summary?.incidents],
    ['Active incidents', model.summary?.openIncidents], ['Commands logged', model.summary?.commands]
  ]
  return <div className="view">
    <div className="hero-grid overview-grid">
      <section className="panel overview-robot" aria-label="Robot presentation">
        <span className="tech robot-id">{robot?.robotId ?? robotId}</span>
        <RobotStage scene="overview" orbit priority />
        <div className="tech robot-caption">
          <span className="success">{robot?.mode ?? 'Mode unavailable'}</span>
          <span>Pump <b>/</b> {robot ? (robot.pumpOn ? 'On' : 'Off') : 'Unknown'}</span>
        </div>
      </section>
      <Trend readings={model.readings} light={light} variant="overview" live={model.live} />
    </div>
    <p className="tech last-seen">Last communication {robot?.lastSeenAt ? formatDate(robot.lastSeenAt) + ' IST' : '—'}</p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" ref={metricsGroup}>
      {metrics.map(([label, value]) => <article className="panel metric" data-enter key={label}>
        <span>{label}</span><strong><AnimatedValue value={value} /></strong>
      </article>)}
    </div>
    <RobotState model={model} />
    <Recent incidents={model.incidents} commands={model.commands} />
  </div>
}

function About() {
  return <div className="view">
    <section className="credits cinema panel" aria-label="EMBER Fire Fighting Robot">
      <p className="credits-title" aria-hidden="true">EMBER</p>
      <RobotStage scene="about" />
      <h2>Fire Fighting Robot</h2>
      <p className="tech">Sujal Katkar <span>/</span> Parth Vichare</p>
    </section>
    <section className="panel about">
      <div className="section-heading"><ChartNoAxesColumn size={22} /><h2>Smart IoT fire-fighting robot</h2></div>
      <p>The system collects three directional flame-sensor readings and records incidents and command outcomes. Simulation lets the team test monitoring and controls before integrating the robot.</p>
      <p>Physical integration uses an Arduino Uno for onboard control and an ESP32 for communication. Pump, movement, and servo values on this dashboard describe reported commands.</p>
      <p>This educational prototype requires supervised testing and a physical power cutoff.</p>
    </section>
  </div>
}

function Target({ robotId, setRobotId }) {
  return <label className="target-selector">Robot
    <select value={robotId} onChange={event => setRobotId(event.target.value)}>
      <option value="sim-001">Simulator</option><option value="001">Robot 001</option>
    </select>
  </label>
}

function positionAccountMenu(account, workspace) {
  const panel = account.querySelector('.account-popover')
  const anchor = account.getBoundingClientRect()
  const left = anchor.right - panel.offsetWidth
  const gap = 12
  const end = window.innerHeight - gap
  let top = anchor.bottom + gap
  const obstacles = [...workspace.querySelectorAll('.page-heading, .control-emergency, .emergency-notice, .flame-alert')]
    .map(element => element.getBoundingClientRect())
    .filter(rect => rect.left < anchor.right && rect.right > left && rect.bottom > top && rect.top < end)
    .sort((first, second) => first.top - second.top)
  const available = []
  for (const obstacle of obstacles) {
    if (obstacle.top - gap > top) available.push({ top, height: obstacle.top - gap - top })
    top = Math.max(top, obstacle.bottom + gap)
  }
  available.push({ top, height: Math.max(0, end - top) })
  const placement = available.find(slot => slot.height >= panel.scrollHeight) ??
    available.reduce((largest, slot) => slot.height > largest.height ? slot : largest)
  panel.style.setProperty('--account-top', (placement.top - anchor.bottom) + 'px')
  panel.style.setProperty('--account-height', placement.height + 'px')
  panel.dataset.positioned = ''
}

function Workspace({ session, logout, theme, toggleTheme, robotId, setRobotId, siren }) {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const account = useRef(null)
  const workspace = useRef(null)
  const [toast, setToast] = useState('')
  const model = useRobot(session.token, robotId, logout)
  const user = session.user
  const { pathname } = location
  const section = navigation.find(([path, , secondary]) => pathname === path || pathname === secondary)
  const light = theme === 'light'
  const simulated = robotId === 'sim-001'
  const reading = model.readings[0]
  const activeIncident = model.incidents.find(item => item.status === 'OPEN' && item.direction === reading?.direction)
  const hasAlert = Boolean(model.live && reading?.fireDetected)
  const { enabled: sirenEnabled, start: startSiren } = siren
  const emergencyActive = Boolean(model.status?.emergency)
  useLayoutEffect(() => {
    if (!accountOpen) return
    const disclosure = account.current
    const content = workspace.current
    const position = () => positionAccountMenu(disclosure, content)
    const observer = new ResizeObserver(position)
    observer.observe(disclosure.closest('.topbar'))
    observer.observe(content)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, { passive: true })
    position()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position)
      delete disclosure.querySelector('.account-popover').dataset.positioned
    }
  }, [accountOpen, pathname, hasAlert, emergencyActive])
  useEffect(() => {
    if (hasAlert && sirenEnabled) return startSiren()
  }, [hasAlert, sirenEnabled, startSiren])
  const notify = message => setToast(typeof message === 'string' ? message : errorMessage(message))
  const initials = user.username.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('')
  const target = <Target {...{ robotId, setRobotId }} />
  const sirenControl = siren.supported && <button type="button" className="icon-button" onClick={siren.toggle}>
    {sirenEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
    {sirenEnabled ? 'Mute siren' : 'Enable siren'}
  </button>

  return <div className="shell">
    <header className="topbar" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        event.currentTarget.querySelector('.mobile-menu').focus()
      }
    }}>
      <Brand />
      <button className="mobile-menu icon-button" onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle navigation" aria-controls="ember-navigation" aria-expanded={menuOpen}><Menu size={21} /></button>
      <nav id="ember-navigation" className={menuOpen ? 'open' : ''} aria-label="Main navigation">
        {navigation.map(([to, label, secondary, secondaryLabel]) => <div key={to} className="nav-section">
          <NavLink end to={to} className={pathname === secondary ? 'current-section' : undefined}
            onClick={() => setMenuOpen(false)}>{label}</NavLink>
          {secondary && <NavLink className="mobile-subnav" end to={secondary}
            onClick={() => setMenuOpen(false)}>{secondaryLabel}</NavLink>}
        </div>)}
        <NavUnderline route={pathname} />
      </nav>
      <div className="top-actions">
        {simulated && <span className="tech simulation">Simulation</span>}
        <details ref={account} className="account-menu" onToggle={event => setAccountOpen(event.currentTarget.open)} onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            event.currentTarget.open = false
            event.currentTarget.querySelector('summary').focus()
          }
        }}>
          <summary aria-label="Account menu">{initials}</summary>
          <div className="panel account-popover">
            <div><strong>{user.username}</strong><small>{user.role}</small></div>
            {target}
            <button className="icon-button" onClick={toggleTheme} aria-label="Switch color theme">
              {light ? <Moon size={18} /> : <Sun size={18} />} {light ? 'Dark' : 'Light'} mode
            </button>
            {sirenControl}
            <Link to="/about" onClick={event => { event.currentTarget.closest('details').open = false }}>About project</Link>
            <button className="icon-button" aria-label="Sign out" onClick={logout}><LogOut size={18} />Sign out</button>
          </div>
        </details>
      </div>
    </header>
    <main ref={workspace} className="workspace" id="workspace">
      <div className="page-heading">
        <AnimatedHeading key={pathname} text={titles[pathname] ?? 'Overview'} shortOnMobile={pathname === '/control'} />
        <div className="heading-actions">
          {section?.[2] && <nav className="subnav" aria-label={section[1] + ' navigation'}>
            <NavLink end to={pathname === section[2] ? section[0] : section[2]}>
              {pathname === section[2] ? section[1] : section[3]} <ArrowUpRight size={15} />
            </NavLink>
          </nav>}
          <Status online={model.online}>{robotId} <b>/</b> {model.loading ? 'Connecting' : model.online ? 'Online' : 'Offline'}</Status>
          {pathname === '/' && <EmergencyButton model={model} notify={notify} user={user} />}
        </div>
        <PageTransition route={pathname} />
      </div>
      <div className="content">
        {model.error && <p className="notice" role="alert">{model.error}</p>}
        {model.online && model.manualPumpStopped && <p className="notice" role="status">Simulator pump is off.</p>}
        {!model.loading && !model.connected && <p className="notice" role="status">Live connection unavailable. Reconnecting when the server is reachable.</p>}
        {model.status?.emergency && <p className="notice emergency-notice" role="alert">Emergency stop is latched.</p>}
        {hasAlert && <div className="flame-alert">
          <span role="alert"><Flame size={18} /><span className="flame-title">Flame detected</span> · <span key={reading.direction} className="flame-direction">{reading.direction}</span></span>
          <div className="flame-actions">
            {sirenControl}
            <Link to="/incidents" state={{ incidentId: activeIncident?.id }}>{activeIncident ? 'View incident' : 'View incidents'} <ArrowUpRight size={15} /></Link>
          </div>
        </div>}
        {model.loading && <LoadingSkeleton label="Loading dashboard data" brand />}
        <RouteContent route={pathname}>
          <Routes>
            <Route path="/" element={<Dashboard {...{ model, light, robotId }} />} />
            <Route path="/control" element={<Controls {...{ model, notify, user }} />} />
            <Route path="/live" element={<Trend readings={model.readings} light={light} variant="live" live={model.live} />} />
            <Route path="/history" element={<History key="sensors" view="sensors" {...{ model, light }} />} />
            <Route path="/incidents" element={<History key="incidents" view="incidents" {...{ model, simulated }} />} />
            <Route path="/commands" element={<History key="commands" view="commands" model={model} />} />
            <Route path="/logs" element={<History key="logs" view="logs" model={model} />} />
            <Route path="/settings" element={<Settings {...{ model, notify, theme, toggleTheme, user, logout, target }} />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </RouteContent>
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
  const siren = useFireSiren()
  const motionVisible = useMotionVisible()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const navigateRef = useRef(navigate)
  useLayoutEffect(() => { navigateRef.current = navigate }, [navigate])
  const logout = useCallback(() => {
    sessionStorage.removeItem('robot-session')
    setSession(null)
    navigateRef.current('/login', { replace: true })
  }, [])
  const onLogin = value => {
    sessionStorage.setItem('robot-session', JSON.stringify(value))
    setSession(value)
    navigate('/', { replace: true })
  }
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    localStorage.setItem('robot-theme', next)
    setTheme(next)
  }

  return <div data-theme={theme} className="app" data-motion-hidden={!motionVisible || undefined}>
    <AquaShield theme={theme} />
    {pathname === '/welcome' ? <Welcome signedIn={Boolean(session)} /> : session ?
      <Workspace key={robotId} {...{ session, logout, theme, toggleTheme, robotId, setRobotId, siren }} /> :
      <Login onLogin={onLogin} />}
  </div>
}
