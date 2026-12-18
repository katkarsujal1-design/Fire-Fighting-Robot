import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, Download } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { RobotStage } from '../components/Cinematic.jsx'
import { AnimatedHeading, LoadingSkeleton, useStagger } from '../components/Motion.jsx'
import { Trend } from '../components/Telemetry.jsx'
import { errorMessage, formatDate, formatDay, formatTime } from '../services/api.js'

const views = {
  sensors: {
    endpoint: '/sensors/history', date: 'recordedAt',
    columns: [['Left ADC', 'leftSensor'], ['Front ADC', 'frontSensor'], ['Right ADC', 'rightSensor'], ['Direction', 'direction']]
  },
  incidents: {
    endpoint: '/incidents', date: 'detectedAt',
    columns: [['Source', 'direction'], ['Response', item => item.pumpOn ? 'Pump commanded' : 'No pump command'], ['Status', 'status']]
  },
  commands: {
    endpoint: '/robot/commands', date: 'createdAt',
    columns: [['Command', 'type'], ['Value', item => JSON.stringify(item.value)], ['Status', 'status'], ['Detail', 'failureReason']]
  },
  logs: {
    endpoint: '/logs', date: 'timestamp',
    columns: [['Event', 'eventType'], ['Message', 'message'], ['Severity', 'severity']]
  }
}

const pageSize = 50
const resolve = (item, accessor) => typeof accessor === 'function' ? accessor(item) : item[accessor]

function IncidentDetail({ item, simulated, model, close }) {
  const currentPump = simulated && model.live && model.status?.pumpOn && model.status.mode === 'AUTOMATIC' &&
    item.direction === model.readings[0]?.direction &&
    model.incidents.some(incident => incident.id === item.id && incident.status === 'OPEN')
  return <section className="incident-detail cinema panel" aria-labelledby="incident-title">
    <div className="incident-copy">
      <p className="tech accent">{simulated ? 'Simulated incident' : 'Incident'} <b>/</b> {formatTime(item.detectedAt)} IST</p>
      <AnimatedHeading as="h2" id="incident-title" tabIndex="-1" text="Flame" accent="detected" letters focusOnMount />
      <p>{item.direction.toLowerCase()} sensor <b>/</b> {item.status.toLowerCase()}</p>
      <p className="muted">Detected {formatDate(item.detectedAt)} IST{item.endedAt && <><br />Ended {formatDate(item.endedAt)} IST</>}</p>
      <span className={'pill ' + (currentPump ? 'mint' : '')}>
        {currentPump ? 'Pump activated' : item.pumpOn ? 'Pump commanded' : 'No pump command recorded'}
      </span>
      <button className="text-button" onClick={close}>Back to incidents</button>
    </div>
    <RobotStage scene="alert" orbit priority />
  </section>
}

const statusTone = value => ['CLOSED', 'ACKNOWLEDGED', 'INFO'].includes(value) ? 'good' :
  ['OPEN', 'FAILED', 'EXPIRED', 'WARNING', 'WARN', 'ERROR', 'CRITICAL'].includes(value) ? 'attention' : ''

export function History({ view, model, light, simulated }) {
  const schema = views[view]
  const { key: locationKey, state } = useLocation()
  const [selection, setSelection] = useState(null)
  const incidentId = selection?.key === locationKey ? selection.id : state?.incidentId
  const isIncident = view === 'incidents'
  const { api } = model
  const [offset, setOffset] = useState(0)
  const [range, setRange] = useState({ from: '', to: '' })
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const records = useRef(null)
  useStagger(records, { selector: 'tbody tr', enabled: Boolean(result?.items.length), replay: result })

  useEffect(() => {
    const controller = new AbortController()
    const iso = value => value ? new Date(value + '+05:30').toISOString() : undefined
    api.get(schema.endpoint, { signal: controller.signal, params: {
      limit: pageSize, offset, from: iso(range.from), to: iso(range.to)
    } }).then(({ data }) => setResult(data))
      .catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)) })
    return () => controller.abort()
  }, [api, offset, range, schema])

  function setPage(value) {
    setError('')
    setResult(null)
    setOffset(value)
  }

  function filter(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setPage(0)
    setRange({ from: values.get('from'), to: values.get('to') })
  }

  function exportCsv() {
    const quote = value => '"' + String(value).replaceAll('"', '""') + '"'
    const records = result.items.map(item => [
      formatDate(item.recordedAt), ...schema.columns.map(([, key]) => resolve(item, key))
    ])
    const csv = [['Time (IST)', ...schema.columns.map(([label]) => label)], ...records]
      .map(row => row.map(quote).join(',')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'flame-sensor-history.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  const selected = isIncident && incidentId
    ? result?.items.find(item => item.id === incidentId) ?? model.incidents.find(item => item.id === incidentId)
    : null
  const selectIncident = id => setSelection({ key: locationKey, id })
  const closeIncident = () => {
    selectIncident(null)
    document.getElementById('incident-row-' + selected.id)?.focus()
  }
  return <div className="view">
    {selected && <IncidentDetail key={selected.id} item={selected} {...{ model, simulated }} close={closeIncident} />}
    {view === 'sensors' && <Trend readings={result?.items ?? []} light={light} label="Historical sensor readings" />}
    <section ref={records} className={'panel records records-' + view} aria-busy={!result && !error}>
      <details className="history-filters">
        <summary className="pill">{range.from || range.to ? 'Date range' : 'All dates'} <ArrowDown size={14} /></summary>
        <form className="filter" onSubmit={filter}>
          <label>From (IST)<input name="from" type="datetime-local" /></label>
          <label>To (IST)<input name="to" type="datetime-local" /></label>
          <button type="submit">Apply filter</button>
        </form>
      </details>
      {view === 'sensors' && <button className="export-records" type="button" disabled={!result?.items.length} onClick={exportCsv}>
        <Download size={16} />Export page
      </button>}
      {error ? <p className="notice" role="alert">{error}</p> : !result ? <LoadingSkeleton label="Loading records" /> :
        result.items.length ? <div className="table-wrap" tabIndex="0" role="region" aria-label="History records"><table>
          <thead><tr><th>Time (IST)</th>{schema.columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{result.items.map(item => <tr key={item.id}>
            <td><time dateTime={item[schema.date]} title={formatDate(item[schema.date]) + ' IST'}>
              {isIncident || view === 'logs' ? <>{formatTime(item[schema.date])}<small className="record-date">{formatDay(item[schema.date])}</small></> :
                formatDate(item[schema.date])}
            </time></td>
            {schema.columns.map(([label, key]) => {
              const value = resolve(item, key)
              let content = value ?? '—'
              if (key === 'status' || key === 'severity') content = <span className={'record-status ' + statusTone(value)}>{content}</span>
              if (isIncident && key === 'direction') content = <button type="button" className="incident-link" id={'incident-row-' + item.id}
                onClick={() => selectIncident(item.id)}>{value?.toLowerCase()} sensor <ArrowUpRight size={15} /></button>
              return <td key={label}>{content}</td>
            })}
          </tr>)}</tbody>
        </table></div> : <p className="empty">No records match this view.</p>}
      <div className="pagination">
        <button disabled={!offset} onClick={() => setPage(Math.max(0, offset - pageSize))}>Previous</button>
        <span>Page {offset / pageSize + 1}</span>
        <button disabled={!result?.hasMore} onClick={() => setPage(offset + pageSize)}>Next</button>
      </div>
    </section>
  </div>
}
