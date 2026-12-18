import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RobotStage } from '../components/Cinematic.jsx'
import { AnimatedValue, LoadingSkeleton } from '../components/Motion.jsx'
import { Recent, RobotState } from '../components/Telemetry.jsx'

const direction = [
  ['FORWARD', ArrowUp, 'up'], ['LEFT', ArrowLeft, 'left'],
  ['STOP', Square, 'stop'], ['RIGHT', ArrowRight, 'right'], ['REVERSE', ArrowDown, 'down']
]

function canCommand(model, user) {
  return Boolean(user.role === 'ADMIN' && model.online && model.status?.commandTransport)
}

async function submit(model, notify, type, value) {
  try {
    const command = await model.send(type, value)
    notify(command.status === 'FAILED' ? 'Command transport failed.' : 'Command submitted. Check its acknowledgement below.')
  } catch (error) {
    notify(error)
  }
}

export function EmergencyButton({ model, user, notify }) {
  return <button className="danger" disabled={!canCommand(model, user) || model.status?.emergency}
    onClick={() => submit(model, notify, 'EMERGENCY', { active: true })}>
    <Square size={13} fill="currentColor" />Emergency stop
  </button>
}

const modes = [['STANDBY', 'Standby'], ['MANUAL', 'Manual'], ['AUTOMATIC', 'Auto']]

export function Controls({ model, user, notify }) {
  const [servo, setServo] = useState(null)
  const robot = model.status
  const allowed = canCommand(model, user)
  const movementAllowed = allowed && !robot?.emergency && robot?.mode === 'MANUAL'
  const send = (type, value) => submit(model, notify, type, value)
  const angle = servo ?? robot?.servoAngle
  const command = model.commands[0]
  return <div className="view">
    {!allowed && <p className="notice">Controls require an administrator, a current connection, and an enabled command transport.</p>}
    <div className="hero-grid control-grid">
      <section className="panel drive-panel" aria-labelledby="drive-title">
        <h2 className="tech" id="drive-title">Manual drive</h2>
        <div className="drive-stage">
          <RobotStage scene="control" priority />
          <div className="direction-pad" role="group" aria-label="Movement">
            {direction.map(([name, Icon, position]) => <button key={name} className={'direction ' + position}
              aria-label={name.charAt(0) + name.slice(1).toLowerCase()}
              disabled={!movementAllowed} onClick={() => send('MOVEMENT', { direction: name })}>
              <Icon size={25} fill={name === 'STOP' ? 'currentColor' : 'none'} />
            </button>)}
          </div>
        </div>
        <div className="drive-caption">
          {command && <p key={command.id + command.status} className={'tech command-feedback ' + (command.status === 'ACKNOWLEDGED' ? 'success' : '')}>
            {command.type} / {command.status}
          </p>}
          <p className="muted">Movement runs for 600 ms per press.</p>
        </div>
      </section>
      <section className="panel operating-panel" aria-label="Operating controls">
        <div className="mode-pills" role="group" aria-label="Operating mode">
          {modes.map(([value, label]) => <button key={value} disabled={!allowed || robot?.emergency}
            aria-pressed={robot?.mode === value} onClick={() => send('MODE', { mode: value })}>{label}</button>)}
        </div>
        <div className="nozzle">
          <label htmlFor="nozzle-angle" className="tech">Nozzle angle <output><AnimatedValue value={angle == null ? '—' : angle + '°'} motion={servo === null} /></output></label>
          <input id="nozzle-angle" type="range" min="0" max="180" value={angle ?? 90}
            style={{ '--range-position': (angle ?? 90) / 1.8 + '%' }}
            disabled={!movementAllowed} onChange={event => setServo(Number(event.target.value))} />
          {servo !== null && <button disabled={!movementAllowed} onClick={() => send('SERVO', { angle: servo })}>Send servo angle</button>}
        </div>
        <div className="pump">
          <div className="pump-heading"><h2>Water pump</h2>
            <span className="pill pump-status" data-pumping={robot?.pumpOn || undefined}><AnimatedValue value={robot ? (robot.pumpOn ? 'On' : 'Off') : 'Unknown'} /></span>
          </div>
          <div className="pump-actions">
            <button disabled={!movementAllowed} onClick={() => send('PUMP', { on: true })}>Pump on for 2 s</button>
            <button disabled={!movementAllowed} onClick={() => send('PUMP', { on: false })}>Pump off</button>
          </div>
        </div>
        <div className="control-emergency">
          <EmergencyButton {...{ model, user, notify }} />
          {robot?.emergency && robot.robotId === 'sim-001' &&
            <button disabled={!allowed} onClick={() => send('EMERGENCY', { active: false })}>Reset simulated stop</button>}
        </div>
      </section>
    </div>
    <RobotState model={model} />
    <Recent incidents={model.incidents} commands={model.commands} />
  </div>
}

export function Settings({ model, user, notify, theme, toggleTheme, logout, target }) {
  const { api } = model
  const [simulation, setSimulation] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api.get('/simulation', { signal: controller.signal }).then(({ data }) => setSimulation(data))
      .catch(() => { if (!controller.signal.aborted) setError('Simulator settings unavailable.') })
    return () => controller.abort()
  }, [api])

  async function update(change) {
    setPending(true)
    try {
      const { data } = await api.patch('/simulation', change)
      setSimulation(data)
      notify('Simulation settings updated.')
    } catch (error) {
      notify(error)
    } finally {
      setPending(false)
    }
  }

  const disabled = pending || user.role !== 'ADMIN'
  return <div className="view">
    <div className="settings-grid">
      <section className="panel settings-panel">
        <h2 className="tech">Appearance</h2>
        <div className="theme-options" role="group" aria-label="Color theme">
          {['dark', 'light'].map(value => <button key={value} className="theme-choice"
            aria-pressed={theme === value} onClick={() => { if (theme !== value) toggleTheme() }}>
            <span className={'theme-preview ' + value} aria-hidden="true"><i /><i /></span>
            {value === 'dark' ? 'Dark' : 'Light'}
          </button>)}
        </div>
        {target}
      </section>
      <section className="panel settings-panel account-panel">
        <h2 className="tech">Account access</h2>
        <div className="account-record"><strong>{user.username}</strong><span className="tech success">{user.role}</span>
          {user.email && <span className="muted">{user.email}</span>}
        </div>
        <button onClick={logout}>Sign out</button>
      </section>
    </div>
    <section className="panel">
      <h2>Simulator</h2>
      <p className="muted">Changes apply only to robot sim-001.</p>
      {error ? <p role="alert" className="notice">{error}</p> : simulation ? <div className="form" aria-busy={pending}>
        <button disabled={disabled} onClick={() => update({ running: !simulation.running })}>
          {simulation.running ? 'Stop simulation' : 'Start simulation'}
          {pending && <span className="button-spinner" aria-hidden="true" />}
        </button>
        <label>Flame direction<select disabled={disabled} value={simulation.flame}
          onChange={event => update({ flame: event.target.value })}>
          <option value="NONE">No flame</option><option value="LEFT">Left</option>
          <option value="FRONT">Front</option><option value="RIGHT">Right</option>
        </select></label>
        <label>Acknowledgement<select disabled={disabled} value={simulation.acknowledgement}
          onChange={event => update({ acknowledgement: event.target.value })}>
          <option value="normal">Normal</option><option value="delayed">Delayed</option>
          <option value="failed">Failed</option><option value="expired">Expired</option>
        </select></label>
      </div> : <LoadingSkeleton label="Loading simulator settings" />}
    </section>
  </div>
}
