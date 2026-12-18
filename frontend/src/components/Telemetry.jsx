import { ArrowDownRight, Flame, Radio } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { LoadingSkeleton } from './Motion.jsx'
import { formatDate } from '../services/api.js'

const ChartPanel = lazy(() => import('./Trend.jsx'))

export function Status({ online, children }) {
  return <span className={'tech status ' + (online ? 'online' : '')}>{children}</span>
}

export function Trend(props) {
  return <Suspense fallback={<LoadingSkeleton label="Loading chart" />}><ChartPanel {...props} /></Suspense>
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
