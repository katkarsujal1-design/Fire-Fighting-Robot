import { ArrowDownRight, Flame, Radio, Waves } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { formatDate } from '../services/api.js'

const ChartPanel = lazy(() => import('./Trend.jsx'))

const sensors = [
  { key: 'leftSensor', label: 'Left sensor', color: '#50b5ee' },
  { key: 'frontSensor', label: 'Front sensor', color: '#f39b62' },
  { key: 'rightSensor', label: 'Right sensor', color: '#61c9a2' }
]

export function Status({ online, children }) {
  return <span className={'status ' + (online ? 'online' : '')}><i />{children}</span>
}

export function Sensors({ reading, live }) {
  return <div className="grid gap-3 md:grid-cols-3">
    {sensors.map(({ key, label, color }) => <article className="panel sensor" key={key}>
      <div className="flex items-center justify-between gap-2">
        <span>{label}</span><Waves size={17} color={color} />
      </div>
      <div className="sensor-value">{live ? reading?.[key] ?? '—' : '—'} <small>ADC</small></div>
      <small>{live ? 'Live reading' : 'Waiting for current readings'}</small>
    </article>)}
  </div>
}

export function Trend(props) {
  return <Suspense fallback={<div className="skeleton" aria-label="Loading chart" />}><ChartPanel {...props} /></Suspense>
}

export function RobotState({ model }) {
  const robot = model.status
  const reading = model.readings[0]
  return <section className="panel">
    <div className="section-heading"><Radio size={19} /><h2>Robot state</h2></div>
    <dl className="stacked">
      <div><dt>Operating mode</dt><dd>{robot?.mode ?? '—'}</dd></div>
      <div><dt>Movement command</dt><dd>{robot?.movement ?? '—'}</dd></div>
      <div><dt>Pump command</dt><dd>{robot ? (robot.pumpOn ? 'On' : 'Off') : '—'}</dd></div>
      <div><dt>Servo command</dt><dd>{robot ? robot.servoAngle + '°' : '—'}</dd></div>
      <div><dt>Emergency stop</dt><dd>{robot ? (robot.emergency ? 'Latched' : 'Clear') : '—'}</dd></div>
      <div><dt>Flame</dt><dd>{model.live ? (reading?.fireDetected ? reading.direction : 'Clear') : 'Unknown'}</dd></div>
    </dl>
  </section>
}

export function Recent({ incidents = [], commands = [] }) {
  return <div className="grid gap-4 lg:grid-cols-2">
    <section className="panel">
      <div className="section-heading"><Flame size={18} /><h2>Recent incidents</h2></div>
      {incidents.length ? incidents.slice(0, 4).map(item => <div className="event" key={item.id}>
        <strong>{item.direction} · {item.status}</strong><span>{formatDate(item.detectedAt)}</span>
      </div>) : <p className="empty">No incidents recorded.</p>}
    </section>
    <section className="panel">
      <div className="section-heading"><ArrowDownRight size={18} /><h2>Recent commands</h2></div>
      {commands.length ? commands.slice(0, 4).map(item => <div className="event" key={item.id}>
        <strong>{item.type} · {item.status}</strong><span>{formatDate(item.createdAt)}</span>
      </div>) : <p className="empty">No commands submitted.</p>}
    </section>
  </div>
}
