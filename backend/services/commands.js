import { ApiError } from '../utils/errors.js'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { fresh } from './telemetry.js'

export function permitted(status, type, value) {
  if (!fresh(status)) return false
  if (type === 'EMERGENCY') return value.active || status.emergency
  if (status.emergency) return false
  return type === 'MODE' || status.mode === 'MANUAL'
}

export async function settle(io, robotId, id, status, failureReason) {
  const now = new Date()
  const updated = await prisma.$transaction(async tx => {
    const changed = await tx.controlCommand.updateMany({
      where: {
        id, robotId, status: 'PENDING',
        expiresAt: status === 'EXPIRED' ? { lte: now } : { gt: now }
      },
      data: { status, acknowledgedAt: ['ACKNOWLEDGED', 'REJECTED'].includes(status) ? now : undefined, failureReason }
    })
    if (!changed.count) return
    await tx.systemLog.create({ data: {
      robotId, eventType: 'COMMAND_' + status, severity: status === 'ACKNOWLEDGED' ? 'INFO' : 'WARNING',
      message: failureReason ?? 'Robot acknowledged command ' + id + '.'
    } })
    return tx.controlCommand.findUniqueOrThrow({ where: { id } })
  })
  if (!updated) return
  io.emit(status === 'ACKNOWLEDGED' ? 'command:ack' : 'command:failed', updated)
  return updated
}

export async function expireCommands(io) {
  const pending = await prisma.controlCommand.findMany({
    where: { status: 'PENDING', expiresAt: { lte: new Date() } },
    select: { id: true, robotId: true }, take: 100
  })
  for (const command of pending) {
    await settle(io, command.robotId, command.id, 'EXPIRED', 'No acknowledgement before expiry.')
  }
}

export async function submitCommand({ io, simulator, broker }, robotId, userId, { type, value }) {
  if (robotId === config.realRobot && type === 'EMERGENCY' && !value.active) {
    throw new ApiError(409, 'Reset the physical emergency stop at the robot.')
  }
  const dispatcher = robotId === config.simulatorRobot ? simulator : broker
  if (!dispatcher.available()) throw new ApiError(409, 'Robot command transport is unavailable.')
  const status = await prisma.robotStatus.findUnique({ where: { robotId } })
  if (!permitted(status, type, value)) {
    throw new ApiError(409, 'Command is unavailable in the current connection or operating mode.')
  }

  if (type === 'MOVEMENT') value = { ...value, durationMs: value.direction === 'STOP' ? 0 : 600 }
  if (type === 'PUMP') value = { ...value, durationMs: value.on ? 2000 : 0 }

  const created = await prisma.controlCommand.create({
    data: { robotId, userId, type, value, expiresAt: new Date(Date.now() + 5000) }
  })

  try {
    await dispatcher.dispatch(created)
  } catch {
    return await settle(io, robotId, created.id, 'FAILED', 'Transport failed.') ?? created
  }
  return created
}
