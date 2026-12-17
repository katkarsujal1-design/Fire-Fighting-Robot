import { useCallback, useEffect, useRef, useState } from 'react'

function playWail(context) {
  const voice = context.createOscillator()
  const sweep = context.createOscillator()
  const depth = context.createGain()
  const filter = context.createBiquadFilter()
  const volume = context.createGain()
  const now = context.currentTime

  voice.type = 'sawtooth'
  voice.frequency.value = 825
  // A slow climb and fall gives the continuous high-low wail of a fire engine.
  sweep.frequency.value = 1 / 4.8
  sweep.setPeriodicWave(context.createPeriodicWave([0, -1], [0, 0], { disableNormalization: true }))
  depth.gain.value = 300
  filter.type = 'lowpass'
  filter.frequency.value = 2100
  filter.Q.value = 0.55
  volume.gain.setValueAtTime(0, now)
  volume.gain.linearRampToValueAtTime(0.13, now + 0.18)

  sweep.connect(depth).connect(voice.frequency)
  voice.connect(filter).connect(volume).connect(context.destination)
  sweep.start(now)
  voice.start(now)

  const disconnect = () => {
    for (const node of [voice, sweep, depth, filter, volume]) node.disconnect()
  }
  voice.onended = disconnect

  return () => {
    if (context.state !== 'running') {
      disconnect()
      if (context.state !== 'closed') {
        voice.stop()
        sweep.stop()
      }
      return
    }
    const release = context.currentTime
    volume.gain.cancelScheduledValues(release)
    volume.gain.setTargetAtTime(0, release, 0.025)
    voice.stop(release + 0.12)
    sweep.stop(release + 0.12)
  }
}

export function useFireSiren() {
  const [muted, setMuted] = useState(() => localStorage.getItem('robot-siren-muted') === 'true')
  const [ready, setReady] = useState(false)
  const audio = useRef(null)
  const supported = Boolean(window.AudioContext || window.webkitAudioContext)

  const unlock = useCallback(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    const context = audio.current ?? new AudioContext()
    audio.current = context
    const update = () => {
      if (audio.current === context) setReady(context.state === 'running')
    }
    context.onstatechange = update
    if (context.state === 'running') update()
    else void context.resume().then(update, update)
  }, [])

  useEffect(() => {
    if (ready || muted || !supported) return
    // The browser requires a gesture before it will play an audible alarm.
    window.addEventListener('click', unlock, true)
    window.addEventListener('keydown', unlock, true)
    return () => {
      window.removeEventListener('click', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [muted, ready, supported, unlock])

  useEffect(() => () => {
    const context = audio.current
    audio.current = null
    if (!context || context.state === 'closed') return
    context.onstatechange = null
    void context.close().catch(() => {})
  }, [])

  const start = useCallback(() => {
    const context = audio.current
    if (context?.state === 'running') return playWail(context)
  }, [])

  function toggle() {
    const nextMuted = ready && !muted
    localStorage.setItem('robot-siren-muted', String(nextMuted))
    setMuted(nextMuted)
    if (!nextMuted) unlock()
  }

  return { enabled: ready && !muted, supported, start, toggle }
}

