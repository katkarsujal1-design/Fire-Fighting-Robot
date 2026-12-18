import { useMemo } from 'react'
import { Chart, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { AnimatedValue, useMotionVisible, useReducedMotion } from './Motion.jsx'
import { formatTime } from '../services/api.js'

Chart.register(LinearScale, LineElement, PointElement, Tooltip)

const sensors = [
  { key: 'leftSensor', label: 'Left', color: '#99EFD3', darkColor: '#226750' },
  { key: 'rightSensor', label: 'Right', color: '#FFC278', darkColor: '#8B490B' },
  { key: 'frontSensor', label: 'Front', color: '#FF612C', darkColor: '#AB3B16' }
]
export default function Trend({ readings, label = 'Sensor trend', light, variant = 'history', live }) {
  const reduced = useReducedMotion()
  const visible = useMotionVisible()
  const animated = !reduced && visible && (variant === 'history' || live)
  const isHistory = variant === 'history'
  const colors = useMemo(() => sensors.map(sensor => light ? sensor.darkColor : sensor.color), [light])
  const chronological = useMemo(() => readings.map(sample => ({ ...sample, time: Date.parse(sample.recordedAt) }))
    .filter(sample => Number.isFinite(sample.time))
    .sort((a, b) => a.time - b.time), [readings])
  const latest = chronological.at(-1)
  const newest = latest?.time
  const samples = useMemo(() => isHistory ? chronological : chronological.filter(sample => sample.time >= newest - 60_000),
    [chronological, isHistory, newest])
  const oldest = samples[0]?.time
  const seconds = Math.max(1, Math.ceil((newest - oldest) / 1000))
  const data = useMemo(() => ({
    datasets: sensors.map(({ key, label }, index) => ({
        label, borderColor: colors[index], backgroundColor: colors[index], borderWidth: 2.4,
        data: samples.map(sample => ({ x: sample.time, y: sample[key] })),
        tension: .24, cubicInterpolationMode: 'monotone',
        pointRadius: samples.map((sample, i) => {
          if (sample.fireDetected && !samples[i - 1]?.fireDetected) return 5
          return i === samples.length - 1 ? 4 : 0
        }),
        pointBackgroundColor: samples.map((sample, i) =>
          sample.fireDetected && !samples[i - 1]?.fireDetected ? '#E13830' : colors[index])
      }))
  }), [samples, colors])
  const windowLabel = Number.isFinite(seconds) ? 'Last ' + seconds + ' sec' : 'Last 60 sec'
  const options = useMemo(() => {
    const muted = light ? '#575053' : '#B3B5BA'
    const grid = light ? '#DDD3CC' : '#383A3D'
    return {
      animation: animated && !isHistory ? { duration: 165, easing: 'easeOutQuart' } : false,
      animations: { x: { duration: 0 }, radius: { duration: 120 } },
      parsing: false, maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' },
      plugins: { tooltip: { animation: { duration: animated ? 100 : 0 }, callbacks: {
        title: entries => entries.length ? formatTime(entries[0].parsed.x) + ' IST' : '',
        label: entry => entry.dataset.label + ' · ' + entry.parsed.y + ' ADC'
      } } },
      scales: {
        x: {
          type: 'linear', min: isHistory || !Number.isFinite(newest) ? undefined : newest - seconds * 1000, max: isHistory ? undefined : newest,
          border: { color: grid }, grid: { display: false },
          ticks: {
            color: muted, maxTicksLimit: 6, display: variant !== 'overview',
            font: { family: 'DM Mono', size: 12 },
            callback: value => formatTime(value)
          }
        },
        y: {
          grace: '12%', min: isHistory ? 0 : undefined, max: isHistory ? 1023 : undefined,
          border: { display: false }, ticks: { color: muted, maxTicksLimit: 5, display: variant !== 'overview' },
          grid: { color: grid, drawTicks: false }
        }
      }
    }
  }, [animated, isHistory, light, variant, newest, seconds])
  return <section className={'panel chart-panel chart-' + variant}>
    <div className="chart-heading">
      {variant !== 'live' && <h2>{variant === 'overview' ? 'Flame intensity' : label}</h2>}
      <p className="tech">Raw ADC <b>/</b> {isHistory ? 'Time (IST)' : windowLabel}</p>
    </div>
    <dl className="sensor-readouts" aria-label="Directional flame sensor readings">
      {sensors.map(({ key, label }, index) => <div key={key} style={{ color: colors[index] }}
        data-flame-sensor={!isHistory && live && latest?.fireDetected && latest.direction === label.toUpperCase() || undefined}>
        <dt>{label}</dt><dd><AnimatedValue value={latest?.[key]} motion={animated} /></dd>
      </div>)}
    </dl>
    {data.datasets[0].data.length ? <>
      <div className="chart-box chart-reveal">
        <Line data={data} options={options} aria-label="Left, right and front flame sensor values over time in Indian Standard Time" />
      </div>
      <p className="chart-note tech">{!isHistory && !live ? 'Stale readings' : variant === 'overview' ? formatTime(newest) + ' IST' : 'Time / IST'}
        {isHistory && ' · Red points mark flame detection'}</p>
    </> : <p className="empty">{!isHistory && !live ? 'Waiting for current readings.' : 'No sensor readings for this view.'}</p>}
  </section>
}
