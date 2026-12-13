import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleStop, Droplet, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Recent, RobotState } from '../components/Telemetry.jsx'

const direction = [
  ['FORWARD', ArrowUp, 'up'], ['LEFT', ArrowLeft, 'left'],
  ['STOP', CircleStop, 'stop'], ['RIGHT', ArrowRight, 'right'], ['REVERSE', ArrowDown, 'down']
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
    <ShieldAlert size={17} />Emergency stop
  </button>
}

export function Controls({ model, user, notify }) {
  const [servo, setServo] = useState(null)
  const robot = model.status
  const movementAllowed = canCommand(model, user) && !robot?.emergency && robot?.mode === 'MANUAL'
  const send = (type, value) => submit(model, notify, type, value)
  return <div className="view">
    {!canCommand(model, user) && <p className="notice">Controls require an administrator, a current connection, and an enabled command transport.</p>}
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="panel">
        <div className="section-heading"><CircleStop size={20} /><h2>Movement</h2></div>
        <p className="muted">Manual mode uses a 600 ms movement command per press.</p>
        <div className="direction-pad">
          {direction.map(([name, Icon, position]) => <button key={name} className={'direction ' + position}
            disabled={!movementAllowed} onClick={() => send('MOVEMENT', { direction: name })}>
            <Icon size={21} />{name.toLowerCase()}
          </button>)}
        </div>
      </section>
      <section className="panel">
        <div className="section-heading"><Droplet size={20} /><h2>Operating controls</h2></div>
        <div className="form">
          <label>Operating mode<select value={robot?.mode ?? 'STANDBY'}
            disabled={!canCommand(model, user) || robot?.emergency}
            onChange={event => send('MODE', { mode: event.target.value })}>
            <option value="STANDBY">Standby</option><option value="AUTOMATIC">Automatic</option><option value="MANUAL">Manual</option>
          </select></label>
          <div className="flex flex-wrap gap-2">
            <button disabled={!movementAllowed} onClick={() => send('PUMP', { on: true })}>Pump on for 2 s</button>
            <button disabled={!movementAllowed} onClick={() => send('PUMP', { on: false })}>Pump off</button>
          </div>
          <label>Servo angle {servo ?? robot?.servoAngle ?? 90}°
            <input type="range" min="0" max="180" value={servo ?? robot?.servoAngle ?? 90}
              disabled={!movementAllowed} onChange={event => setServo(Number(event.target.value))} />
          </label>
          <button disabled={!movementAllowed || servo === null} onClick={() => send('SERVO', { angle: servo })}>Send servo angle</button>
          <div className="flex flex-wrap gap-2">
            <EmergencyButton {...{ model, user, notify }} />
            <button disabled={!canCommand(model, user) || !robot?.emergency || robot.robotId !== 'sim-001'}
              onClick={() => send('EMERGENCY', { active: false })}>Reset simulated stop</button>
          </div>
        </div>
      </section>
    </div>
    <RobotState model={model} />
    <Recent incidents={model.incidents} commands={model.commands} />
  </div>
}

export function Settings({ model, user, notify, theme, toggleTheme }) {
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
    <section className="panel">
      <h2>Appearance</h2>
      <button onClick={toggleTheme}>Switch to {theme === 'dark' ? 'light' : 'dark'} mode</button>
    </section>
    <section className="panel">
      <h2>Simulator</h2>
      <p className="muted">Changes apply only to robot sim-001.</p>
      {error ? <p role="alert" className="notice">{error}</p> : simulation ? <div className="form">
        <button disabled={disabled} onClick={() => update({ running: !simulation.running })}>
          {simulation.running ? 'Stop simulation' : 'Start simulation'}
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
      </div> : <div className="skeleton" aria-label="Loading simulator settings" />}
    </section>
  </div>
}
