import { randomUUID } from 'node:crypto'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { ingest, statusView } from '../services/telemetry.js'
import { permitted, settle } from '../services/commands.js'

export async function createSimulator(io) {
  const robotId = config.simulatorRobot
  const settings = { running: config.simulation, flame: 'NONE', acknowledgement: 'normal' }
  const timers = new Set()
  let pulse
  let movementTimeout
  let pumpTimeout
  let generation = 0
  let automaticFlame = 'NONE'
  let aligned = false
  let work = Promise.resolve()

  function serialize(task) {
    const current = work.then(task)
    work = current.catch(() => {})
    return current
  }

  const report = async (data) => {
    const robot = await prisma.robotStatus.update({ where: { robotId }, data })
    const view = statusView(robot)
    io.emit('robot:status', view)
    return view
  }

  const schedule = (callback, delay) => {
    const timer = setTimeout(() => {
      serialize(() => {
        if (timers.delete(timer)) return callback()
      }).catch(() => console.error('Simulator operation failed.'))
    }, delay)
    timers.add(timer)
    return timer
  }

  const cancel = (timer) => {
    clearTimeout(timer)
    timers.delete(timer)
  }

  const tick = async () => {
    const flame = aligned ? 'FRONT' : settings.flame
    const sample = () => 820 + Math.floor(Math.random() * 100)
    const value = (direction) => flame === direction ? 130 + Math.floor(Math.random() * 70) : sample()
    const robot = await report({ connected: true, lastSeenAt: new Date() })
    await ingest({
      robotId, readingId: randomUUID(), leftSensor: value('LEFT'), frontSensor: value('FRONT'),
      rightSensor: value('RIGHT'), recordedAt: new Date(),
      fireDetected: flame !== 'NONE', direction: flame
    }, io)
    if (robot.mode === 'AUTOMATIC' && !robot.emergency && automaticFlame !== flame) {
      automaticFlame = flame
      cancel(movementTimeout)
      cancel(pumpTimeout)
      const movement = flame === 'LEFT' || flame === 'RIGHT' ? flame : 'STOP'
      const pumpOn = flame === 'FRONT'
      await report({ movement, pumpOn })
      if (movement !== 'STOP') {
        movementTimeout = schedule(async () => {
          // A completed turn puts the simulated flame in front without changing the injected source.
          aligned = true
          await tick()
        }, 600)
      }
      if (pumpOn) {
        await prisma.fireIncident.updateMany({ where: { robotId, status: 'OPEN' }, data: { pumpOn: true } })
      }
    }
  }

  function startPulse() {
    const activeGeneration = generation
    cancel(pulse)
    pulse = schedule(async function sample() {
      if (!settings.running || activeGeneration !== generation) return
      try {
        await tick()
      } finally {
        if (settings.running && activeGeneration === generation) pulse = schedule(sample, config.simulationInterval)
      }
    }, 0)
  }

  async function configure(change) {
    const wasRunning = settings.running
    const previousFlame = settings.flame
    Object.assign(settings, change)
    const flameChanged = previousFlame !== settings.flame
    if (flameChanged) {
      aligned = false
      automaticFlame = null
    }
    if (wasRunning !== settings.running) {
      generation++
      aligned = false
      automaticFlame = 'NONE'
      if (settings.running) {
        startPulse()
      } else {
        for (const timer of timers) cancel(timer)
        await report({ connected: false, movement: 'STOP', pumpOn: false, mode: 'STANDBY' })
      }
      io.emit('robot:connection', { robotId, connected: settings.running })
      await prisma.systemLog.create({ data: {
        robotId, eventType: 'SIMULATION', severity: 'INFO',
        message: settings.running ? 'Simulation started.' : 'Simulation stopped.'
      } })
    } else if (settings.running && flameChanged) {
      await tick()
    }
    return { ...settings }
  }

  async function dispatch(command) {
    if (command.robotId !== robotId) throw new Error('Invalid simulator target')
    const activeGeneration = generation
    const outcome = settings.acknowledgement
    if (outcome === 'expired') return
    schedule(async () => {
      if (Date.now() >= command.expiresAt.getTime()) return
      const robot = await prisma.robotStatus.findUniqueOrThrow({ where: { robotId } })
      const { type, value } = command
      if (!settings.running || activeGeneration !== generation || !permitted(robot, type, value)) {
        return settle(io, robotId, command.id, 'REJECTED', 'Robot status changed before execution.')
      }
      if (outcome === 'failed') return settle(io, robotId, command.id, 'FAILED', 'Simulated actuator failure.')
      if (type === 'MODE' || type === 'EMERGENCY') {
        aligned = false
        automaticFlame = 'NONE'
        cancel(movementTimeout)
        cancel(pumpTimeout)
        await report({
          movement: 'STOP', pumpOn: false,
          mode: type === 'MODE' ? value.mode : 'STANDBY',
          emergency: type === 'EMERGENCY' ? value.active : undefined
        })
      } else if (type === 'MOVEMENT') {
        cancel(movementTimeout)
        await report({ movement: value.direction })
        if (value.durationMs) movementTimeout = schedule(() => report({ movement: 'STOP' }), value.durationMs)
      } else if (type === 'PUMP') {
        cancel(pumpTimeout)
        await report({ pumpOn: value.on })
        if (value.on) {
          await prisma.fireIncident.updateMany({ where: { robotId, status: 'OPEN' }, data: { pumpOn: true } })
          pumpTimeout = schedule(() => report({ pumpOn: false }), value.durationMs)
        }
      } else {
        await report({ servoAngle: value.angle })
      }
      await settle(io, robotId, command.id, 'ACKNOWLEDGED')
    }, outcome === 'delayed' ? 2200 : 120)
  }

  await report({ connected: false, movement: 'STOP', pumpOn: false, mode: 'STANDBY' })
  if (settings.running) startPulse()
  return {
    available: () => settings.running,
    settings: () => ({ ...settings }),
    configure: (change) => serialize(() => configure(change)),
    dispatch,
    close: () => {
      settings.running = false
      generation++
      for (const timer of timers) cancel(timer)
    }
  }
}
