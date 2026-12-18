import { memo, useLayoutEffect, useRef } from 'react'

const themeDuration = 1050
const palette = {
  dark: ['#050d19', '#0d2031', '#0077b6', '#00c9ff', '#7ce8ed', '#caf0f8'],
  light: ['#ecf6fb', '#e0f4ff', '#0077b6', '#48cae4', '#90e0ef', '#f8fcff']
}
const channels = Object.fromEntries(Object.entries(palette).map(([theme, colors]) => [
  theme, colors.map(color => [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16)))
]))

// Baseline, amplitude, thickness, frequency, speed, phase, and diagonal slope.
const ribbons = [
  [.31, .13, .085, 4.1, .17, .6, -.29],
  [.45, .19, .14, 5.8, .23, 2.4, .26],
  [.58, .16, .11, 4.8, .28, 4.5, -.38],
  [.72, .15, .15, 5.2, .20, 5.4, -.29],
  [.84, .11, .11, 6.3, .32, 2.1, .25]
]
const turn = Math.PI * 2
const clamp = (number, min, max) => Math.max(min, Math.min(max, number))
const fraction = number => number - Math.floor(number)
const ease = value => value * value * (3 - 2 * value)
const rgba = (color, alpha = 1) => 'rgba(' + color + ',' + alpha + ')'
const mix = (progress, dark, light) => dark + (light - dark) * progress
const bubbles = Array.from({ length: 32 }, (_, index) => ({
  x: .035 + .93 * fraction(index * .61803399),
  offset: fraction(.21 + index * .75487767),
  radius: 1 + 5 * fraction(index * .42651 + .11) ** 1.7,
  speed: 11 + 17 * fraction(index * .38196601),
  phase: index * 1.97
}))

function createPaint(context, atmosphereCanvas, width, height, theme) {
  const [base, atmosphere, ocean, cyan, aqua, reflection] = channels.dark.map((color, index) =>
    color.map((component, channel) => Math.round(mix(theme, component, channels.light[index][channel]))).join(',')
  )
  const edge = channels.dark[4].map((component, index) =>
    Math.round(mix(theme, component, channels.light[2][index]))
  ).join(',')
  const rim = channels.dark[3].map((component, index) =>
    Math.round(mix(theme, component, channels.light[2][index]))
  ).join(',')
  const atmosphereContext = atmosphereCanvas.getContext('2d', { alpha: false })
  atmosphereContext.setTransform(atmosphereCanvas.width / width, 0, 0, atmosphereCanvas.height / height, 0, 0)
  const background = atmosphereContext.createLinearGradient(0, 0, width * .75, height)
  background.addColorStop(0, rgba(base))
  background.addColorStop(.54, rgba(atmosphere))
  background.addColorStop(1, rgba(base))

  const halo = (x, y, radius, color, opacity) => {
    const glow = atmosphereContext.createRadialGradient(x, y, 0, x, y, radius)
    glow.addColorStop(0, rgba(color, opacity))
    glow.addColorStop(.48, rgba(color, opacity * .46))
    glow.addColorStop(1, rgba(color, 0))
    return glow
  }
  const spread = Math.max(width, height)
  const soft = halo(width * .73, height * .52, spread * .69, ocean, mix(theme, .34, .19))
  const overhead = halo(width * .13, height * .19, spread * .48, cyan, mix(theme, .12, .22))
  for (const fill of [background, soft, overhead]) {
    atmosphereContext.fillStyle = fill
    atmosphereContext.fillRect(0, 0, width, height)
  }

  const horizontal = (color, intensity) => {
    const gradient = context.createLinearGradient(0, 0, width, 0)
    gradient.addColorStop(0, rgba(color, intensity * .22))
    gradient.addColorStop(.23, rgba(color, intensity * .76))
    gradient.addColorStop(.63, rgba(color, intensity))
    gradient.addColorStop(1, rgba(color, intensity * .38))
    return gradient
  }
  return {
    aqua, reflection,
    deepWater: horizontal(ocean, mix(theme, .19, .22)),
    water: horizontal(cyan, mix(theme, .17, .23)),
    glow: horizontal(cyan, mix(theme, .14, .20)),
    crest: horizontal(edge, mix(theme, .58, .47)),
    lowerEdge: horizontal(cyan, mix(theme, .23, .39)),
    bubbleRim: rgba(rim, mix(theme, .66, .57)),
    bubbleShine: rgba(reflection, .9)
  }
}

function drawWater(context, width, height, time, paint, samples, top, bottom) {
  const step = width / (samples - 1)
  const amplitudeScale = width < 620 ? .78 : 1
  const trace = (depth, start = 0, end = samples - 1) => {
    context.beginPath()
    context.moveTo(start * step, mix(depth, top[start], bottom[start]))
    for (let index = start + 1; index <= end; index += 1) {
      context.lineTo(index * step, mix(depth, top[index], bottom[index]))
    }
  }
  for (const [baseline, amplitude, thickness, frequency, speed, offset, slope] of ribbons) {
    const phase = time * speed + offset
    for (let index = 0; index < samples; index += 1) {
      const x = index / (samples - 1)
      const upper = baseline + (x - .5) * slope + amplitudeScale * amplitude * (
        Math.sin(x * frequency + phase) + .29 * Math.sin(x * frequency * 1.67 - phase * .71)
      )
      const depth = thickness * (.70 + .30 * Math.sin(x * 3.1 - phase * .57))
      top[index] = upper * height
      bottom[index] = (upper + depth) * height
    }

    trace(0)
    for (let index = samples - 1; index >= 0; index -= 1) context.lineTo(index * step, bottom[index])
    context.closePath()
    context.fillStyle = paint.deepWater
    context.fill()

    trace(.04)
    for (let index = samples - 1; index >= 0; index -= 1) {
      context.lineTo(index * step, mix(.55, top[index], bottom[index]))
    }
    context.closePath()
    context.fillStyle = paint.water
    context.fill()

    trace(.03)
    context.strokeStyle = paint.glow
    context.globalAlpha = .35
    context.lineWidth = 18
    context.stroke()
    context.globalAlpha = .68
    context.lineWidth = 7
    context.stroke()
    context.globalAlpha = 1
    context.lineWidth = 1.25
    context.strokeStyle = paint.crest
    context.stroke()

    trace(.93)
    context.lineWidth = .8
    context.strokeStyle = paint.lowerEdge
    context.stroke()

    const center = .5 + .31 * Math.sin(phase * .63)
    const start = clamp(Math.floor((center - .20) * (samples - 1)), 0, samples - 3)
    const end = clamp(Math.ceil((center + .20) * (samples - 1)), start + 2, samples - 1)
    const streak = context.createLinearGradient(start * step, 0, end * step, 0)
    streak.addColorStop(0, rgba(paint.reflection, 0))
    streak.addColorStop(.45, rgba(paint.reflection, .88))
    streak.addColorStop(1, rgba(paint.aqua, 0))
    trace(.12, start, end)
    context.strokeStyle = streak
    context.lineWidth = 1.7
    context.stroke()
    trace(.27, start, end)
    context.lineWidth = .65
    context.globalAlpha = .44
    context.stroke()
    context.globalAlpha = 1
  }
}

function drawBubbles(context, width, height, time, paint) {
  const count = width < 620 ? 14 : width < 900 ? 23 : bubbles.length
  for (let index = 0; index < count; index += 1) {
    const bubble = bubbles[index]
    const progress = fraction(bubble.offset + time * bubble.speed / (height + 30))
    const x = width * bubble.x + 12 * Math.sin(time * .44 + bubble.phase)
    const y = height + 15 - progress * (height + 30)
    const fade = Math.min(1, progress * 12, (1 - progress) * 12)
    context.globalAlpha = fade * (.72 + .23 * Math.sin(time * .72 + bubble.phase))
    context.beginPath()
    context.arc(x, y, bubble.radius, 0, turn)
    context.lineWidth = .85
    context.strokeStyle = paint.bubbleRim
    context.stroke()
    context.beginPath()
    context.arc(x, y, bubble.radius * .82, Math.PI * 1.05, Math.PI * 1.67)
    context.lineWidth = Math.min(1.25, bubble.radius * .55)
    context.strokeStyle = paint.bubbleShine
    context.stroke()
  }
  context.globalAlpha = 1
}

function animateBackground(canvas, initialTheme) {
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) return
  const atmosphereCanvas = document.createElement('canvas')
  atmosphereCanvas.width = 192
  atmosphereCanvas.height = 192
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const top = new Float32Array(72)
  const bottom = new Float32Array(72)
  let width = 0
  let height = 0
  let paint
  let frame = 0
  let previous = 0
  let lastDraw = 0
  let time = 0
  let theme = initialTheme === 'light' ? 1 : 0
  let target = theme
  let origin = theme
  let transitionTime = themeDuration
  let lowQuality = false
  let performanceSample = 0
  let slowFrames = 0
  let contextLost = false

  function render() {
    if (!width || !height || contextLost) return
    paint ??= createPaint(context, atmosphereCanvas, width, height, theme)
    context.drawImage(atmosphereCanvas, 0, 0, width, height)
    const samples = lowQuality ? 36 : width < 620 ? 48 : top.length
    drawWater(context, width, height, time, paint, samples, top, bottom)
    drawBubbles(context, width, height, time, paint)
    if (!canvas.hasAttribute('data-ready')) canvas.dataset.ready = ''
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect()
    width = bounds.width
    height = bounds.height
    if (!width || !height || contextLost) return
    const maxRatio = lowQuality ? .78 : width < 620 ? 1.25 : 1.5
    const scale = Math.min(window.devicePixelRatio || 1, maxRatio, Math.sqrt(2200000 / (width * height)))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    context.lineJoin = 'round'
    paint = undefined
    render()
  }

  const canAnimate = () => !document.hidden && !reducedMotion.matches && !contextLost
  function tick(now) {
    const elapsed = previous ? now - previous : 0
    previous = now
    time += Math.min(elapsed, 60) / 1000
    if (theme !== target) {
      transitionTime = Math.min(transitionTime + elapsed, themeDuration)
      theme = mix(ease(transitionTime / themeDuration), origin, target)
      paint = undefined
    }
    if (!lowQuality && elapsed) {
      performanceSample += 1
      if (elapsed > 23) slowFrames += 1
      if (performanceSample >= 45) {
        if (slowFrames > 22) {
          lowQuality = true
          resize()
        }
        performanceSample = 0
        slowFrames = 0
      }
    }
    if (now - lastDraw >= (lowQuality ? 30 : 0)) {
      render()
      lastDraw = now
    }
    frame = requestAnimationFrame(tick)
  }

  function resume() {
    cancelAnimationFrame(frame)
    previous = 0
    performanceSample = 0
    slowFrames = 0
    if (reducedMotion.matches) {
      theme = target
      paint = undefined
      render()
    }
    if (canAnimate()) frame = requestAnimationFrame(tick)
  }

  function contextUnavailable() {
    contextLost = true
    delete canvas.dataset.ready
    resume()
  }

  function contextRestored() {
    contextLost = false
    resize()
    resume()
  }

  function setTheme(next) {
    target = next === 'light' ? 1 : 0
    origin = theme
    transitionTime = 0
    if (reducedMotion.matches) {
      theme = target
      paint = undefined
      render()
    }
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', resume)
  reducedMotion.addEventListener('change', resume)
  canvas.addEventListener('contextlost', contextUnavailable)
  canvas.addEventListener('contextrestored', contextRestored)
  resize()
  resume()
  return {
    setTheme,
    cleanup() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', resume)
      reducedMotion.removeEventListener('change', resume)
      canvas.removeEventListener('contextlost', contextUnavailable)
      canvas.removeEventListener('contextrestored', contextRestored)
    }
  }
}

export const AquaShield = memo(function AquaShield({ theme }) {
  const canvas = useRef(null)
  const animation = useRef(null)

  useLayoutEffect(() => {
    const surface = canvas.current
    animation.current = animateBackground(surface, surface.closest('.app').dataset.theme)
    return () => animation.current?.cleanup()
  }, [])

  useLayoutEffect(() => {
    animation.current?.setTheme(theme)
  }, [theme])

  return <div className="aqua-shield" aria-hidden="true">
    <canvas ref={canvas} />
  </div>
})
