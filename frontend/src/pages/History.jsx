import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Trend } from '../components/Telemetry.jsx'
import { errorMessage, formatDate } from '../services/api.js'

const views = {
  sensors: {
    endpoint: '/sensors/history', date: 'recordedAt',
    columns: [['Left ADC', 'leftSensor'], ['Front ADC', 'frontSensor'], ['Right ADC', 'rightSensor'], ['Direction', 'direction']]
  },
  incidents: {
    endpoint: '/incidents', date: 'detectedAt',
    columns: [['Direction', 'direction'], ['Status', 'status'], ['Pump commanded', item => item.pumpOn ? 'Yes' : 'No'], ['Ended (IST)', item => formatDate(item.endedAt)]]
  },
  commands: {
    endpoint: '/robot/commands', date: 'createdAt',
    columns: [['Command', 'type'], ['Value', item => JSON.stringify(item.value)], ['Status', 'status'], ['Detail', 'failureReason']]
  },
  logs: {
    endpoint: '/logs', date: 'timestamp',
    columns: [['Event', 'eventType'], ['Severity', 'severity'], ['Message', 'message']]
  }
}

const pageSize = 50
const resolve = (item, accessor) => typeof accessor === 'function' ? accessor(item) : item[accessor]

export function History({ view, model, light }) {
  const schema = views[view]
  const { api } = model
  const [offset, setOffset] = useState(0)
  const [range, setRange] = useState({ from: '', to: '' })
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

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

  return <div className="view">
    {view === 'sensors' && <Trend readings={result?.items ?? []} light={light} label="Historical sensor readings" />}
    <section className="panel">
      <form className="filter" onSubmit={filter}>
        <label>From (IST)<input name="from" type="datetime-local" /></label>
        <label>To (IST)<input name="to" type="datetime-local" /></label>
        <button type="submit">Apply filter</button>
        {view === 'sensors' && <button type="button" disabled={!result?.items.length} onClick={exportCsv}>
          <Download size={16} />Export page
        </button>}
      </form>
      {error ? <p className="notice" role="alert">{error}</p> : !result ? <div className="skeleton" aria-label="Loading records" /> :
        result.items.length ? <div className="table-wrap"><table>
          <thead><tr><th>Time (IST)</th>{schema.columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{result.items.map(item => <tr key={item.id}>
            <td>{formatDate(item[schema.date])}</td>
            {schema.columns.map(([label, key]) => <td key={label}>{resolve(item, key) ?? '—'}</td>)}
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
