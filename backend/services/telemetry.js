import { config } from '../config.js'
import { prisma } from '../database/client.js'

export function fresh(status) {
  return Boolean(status?.connected && status.lastSeenAt &&
    Date.now() - status.lastSeenAt.getTime() < config.freshness)
}

export function statusView(status) {
  return { ...status, connected: fresh(status) }
}

export async function ingest(reading, io) {
  const { robotId, readingId, recordedAt } = reading
  const now = new Date()
  const result = await prisma.$transaction(async tx => {
    // Lock the robot row so duplicate checks, incident transitions and throttling are serialized.
    const robot = await tx.robotStatus.update({ where: { robotId }, data: { robotId } })
    const duplicate = await tx.sensorReading.findUnique({
      where: { robotId_readingId: { robotId, readingId } }
    })
    if (duplicate) return { stored: false, duplicate: true }

    const previous = await tx.sensorReading.findFirst({
      where: { robotId, recordedAt: { lte: recordedAt } }, orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }]
    })
    const changed = Boolean(previous?.fireDetected) !== reading.fireDetected ||
      (reading.fireDetected && previous?.direction !== reading.direction)
    const withinInterval = previous && recordedAt.getTime() - previous.recordedAt.getTime() < config.telemetryInterval
    const current = !robot.telemetryAt || recordedAt > robot.telemetryAt

    let incident
    if (current) {
      await tx.robotStatus.update({ where: { robotId }, data: { telemetryAt: recordedAt } })
      const open = await tx.fireIncident.findFirst({ where: { robotId, status: 'OPEN' } })
      if (reading.fireDetected && !open) {
        incident = await tx.fireIncident.create({
          data: { robotId, direction: reading.direction, detectedAt: recordedAt, pumpOn: robot.pumpOn }
        })
        await tx.systemLog.create({ data: {
          robotId, eventType: 'FLAME_DETECTED', severity: 'WARNING', message: 'Flame reported by ' + robotId
        } })
      } else if (!reading.fireDetected && open) {
        await tx.fireIncident.update({
          where: { id: open.id }, data: { status: 'CLOSED', endedAt: recordedAt }
        })
      }
    }

    const stored = changed || !withinInterval
    const value = stored ? await tx.sensorReading.create({ data: { ...reading, receivedAt: now } }) : reading
    return { stored, duplicate: false, current, reading: value, incident }
  })

  if (result.current) io.emit('sensor:update', result.reading)
  if (result.incident) io.emit('incident:detected', result.incident)
  return result
}
