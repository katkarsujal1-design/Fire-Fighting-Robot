import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const sequences = {
  welcome: [40, 98, 60], login: [95, 45, 60], overview: [4, 95, 40],
  control: [85, 18, 57], alert: [4, 46, 22], about: [0, 99, 61]
}
const frameUrl = frame => import.meta.env.BASE_URL + 'ember/robot/' + String(frame).padStart(3, '0') + '.webp'

export function Brand() {
  return <Link className="brand" to="/welcome" aria-label="EMBER welcome">
    <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>EMBER
  </Link>
}

export function Embers() {
  return <div className="embers" aria-hidden="true">
    {Array.from({ length: 25 }, (_, i) => <i key={i} style={{
      '--x': (i * 37 % 101) + '%', '--y': (i * 29 % 103) + '%',
      '--delay': -(i * .63) + 's', '--duration': (5 + i % 7) + 's',
      '--drift': (i % 2 ? -18 : 12) + 'px'
    }} />)}
  </div>
}

function turntableFrames(start, end, poster, intro) {
  const direction = Math.sign(end - start)
  const outward = Array.from({ length: Math.abs(end - start) + 1 }, (_, i) => start + i * direction)
  const cycle = [...outward, ...outward.slice(1, -1).reverse()]
  const opening = intro ? Array.from({ length: start - 6 }, (_, i) => i + 6) : []
  const offset = intro ? 0 : cycle.indexOf(poster)
  return index => {
    if (index < opening.length) return opening[index]
    return cycle[(index - opening.length + offset) % cycle.length]
  }
}

export function RobotStage({ scene, orbit = false, intro = false, priority = false }) {
  const stage = useRef(null)
  const surface = useRef(null)
  const [first, last, poster] = sequences[scene]
  useEffect(() => {
    const element = stage.current
    const context = surface.current.getContext('2d')
    if (!context) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const narrow = matchMedia('(max-width: 600px)')
    const start = scene === 'overview' && narrow.matches ? 10 : first
    const end = scene === 'overview' && narrow.matches ? 88 : scene === 'control' && narrow.matches ? 16 : last
    const frameAt = turntableFrames(start, end, poster, intro)
    const network = new AbortController()
    const frames = new Map()
    const frameDuration = 1000 / 24
    const lookahead = 10
    let visible = false
    let request = 0
    let pending = 0
    let step = 0
    let deadline = 0

    function bufferFrame(frame) {
      const entry = { bitmap: null, failed: false }
      frames.set(frame, entry)
      pending++
      fetch(frameUrl(frame), { signal: network.signal })
        .then(response => {
          if (!response.ok) throw new Error('Robot frame is unavailable')
          return response.blob()
        })
        .then(blob => createImageBitmap(blob))
        .then(bitmap => {
          if (network.signal.aborted) bitmap.close()
          else entry.bitmap = bitmap
        })
        .catch(() => { entry.failed = true })
        .finally(() => { pending-- })
    }

    function buffer() {
      const upcoming = new Set(Array.from({ length: lookahead }, (_, i) => frameAt(step + i)))
      for (const [frame, entry] of frames) {
        if (!upcoming.has(frame) && (entry.bitmap || entry.failed)) {
          entry.bitmap?.close()
          frames.delete(frame)
        }
      }
      for (const frame of upcoming) {
        if (pending >= 4) break
        if (!frames.has(frame)) bufferFrame(frame)
      }
    }

    function tick(now) {
      const frame = frameAt(step)
      const entry = frames.get(frame)
      if (now >= deadline && (entry?.bitmap || entry?.failed)) {
        if (entry.bitmap) {
          context.clearRect(0, 0, context.canvas.width, context.canvas.height)
          context.drawImage(entry.bitmap, 0, 0)
          element.setAttribute('data-playing', '')
        }
        step++
        // Slow slightly near the ends of the arc, then reverse through adjacent frames.
        const distance = Math.min(Math.abs(frame - start), Math.abs(frame - end))
        const nearTurn = frame >= Math.min(start, end) && frame <= Math.max(start, end)
        const interval = frameDuration + (nearTurn ? Math.max(0, 4 - distance) * 5 : 0)
        // Give a late frame its full display time instead of jumping to the current wall-clock position.
        deadline = now - deadline > interval ? now + interval : deadline + interval
      }
      buffer()
      request = requestAnimationFrame(tick)
    }

    function update() {
      cancelAnimationFrame(request)
      request = 0
      deadline = 0
      if (motion.matches) {
        element.removeAttribute('data-playing')
        element.querySelector('img').src = frameUrl(poster)
      }
      else if (visible && !document.hidden) {
        buffer()
        request = requestAnimationFrame(tick)
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    observer.observe(element)
    motion.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
      network.abort()
      cancelAnimationFrame(request)
      element.removeAttribute('data-playing')
      for (const entry of frames.values()) entry.bitmap?.close()
    }
  }, [scene, first, last, poster, intro])

  return <div ref={stage} className={`robot-stage robot-stage--${scene}${orbit ? ' with-orbit' : ''}`} aria-hidden="true">
    {orbit && <div className="robot-orbit" />}
    <img src={frameUrl(intro ? 6 : poster)} alt="" width="900" height="690" decoding="async"
      fetchPriority={priority ? 'high' : 'auto'} loading={priority ? 'eager' : 'lazy'} />
    <canvas className="robot-turntable" ref={surface} width="900" height="690" />
  </div>
}

export function Welcome({ signedIn }) {
  const [intro, setIntro] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 1450)
    return () => clearTimeout(timer)
  }, [])
  return <main className={'welcome cinema ' + (intro ? 'welcome-intro' : '')}>
    <Embers />
    <header className="welcome-header">
      <Brand /><span className="tech welcome-label">Fire Fighting Robot</span>
      <Link className="pill ivory" to={signedIn ? '/' : '/login'}>{signedIn ? 'Console' : 'Sign in'} <ArrowUpRight size={16} /></Link>
    </header>
    <div className="welcome-body">
      <div className="welcome-copy">
        <p className="tech accent">FR–01 <span>/</span> Robotics</p>
        <h1>Into the <em>heat.</em></h1>
        <Link className="pill primary" to={signedIn ? '/' : '/login'}>Open console <ArrowRight size={17} /></Link>
      </div>
      <RobotStage scene="welcome" intro priority />
    </div>
    <footer className="welcome-footer tech"><span>Arduino Uno <b>+</b> ESP32</span><span>3D concept model</span></footer>
    {intro && <button className="skip-intro" onClick={() => setIntro(false)}>Skip intro</button>}
  </main>
}
