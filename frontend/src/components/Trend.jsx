import { Activity } from 'lucide-react'
import { CategoryScale, Chart, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { formatTime } from '../services/api.js'

Chart.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend)

const sensors = [
  { key: 'leftSensor', label: 'Left sensor', color: '#50b5ee' },
  { key: 'frontSensor', label: 'Front sensor', color: '#f39b62' },
  { key: 'rightSensor', label: 'Right sensor', color: '#61c9a2' }
]

export default function Trend({ readings, label = 'Sensor trend', light }) {
  const samples = [...readings].reverse()
  const muted = light ? '#515e57' : '#9aa9a0'
  const grid = light ? '#dce3df' : '#2c3531'
  const data = {
    labels: samples.map(sample => formatTime(sample.recordedAt)),
    datasets: sensors.map(({ key, label, color }) => ({
      label, borderColor: color, backgroundColor: color, data: samples.map(sample => sample[key]),
      tension: 0.2, borderWidth: 2, pointRadius: samples.map((sample, i) =>
        sample.fireDetected && !samples[i - 1]?.fireDetected ? 5 : 0),
      pointBackgroundColor: samples.map(sample => sample.fireDetected ? '#f87768' : color)
    }))
  }
  return <section className="panel chart-panel">
    <div className="section-heading"><Activity size={19} /><h2>{label}</h2></div>
    {samples.length ? <>
      <div className="chart-box">
        <Line data={data} options={{
          animation: false, maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' },
          plugins: { legend: { labels: { color: muted, usePointStyle: true, boxWidth: 8 } } },
          scales: {
            x: { grid: { display: false }, ticks: { color: muted, maxTicksLimit: 6 } },
            y: { min: 0, max: 1023, ticks: { color: muted, maxTicksLimit: 5 }, grid: { color: grid } }
          }
        }} aria-label="Flame sensor values over time in Indian Standard Time" />
      </div>
      <p className="muted text-xs">Time in IST. Red points mark a detected flame transition.</p>
    </> : <p className="empty">No sensor readings for this view.</p>}
  </section>
}
