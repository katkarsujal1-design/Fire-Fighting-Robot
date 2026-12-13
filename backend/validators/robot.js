import { z } from 'zod'

const direction = z.enum(['NONE', 'LEFT', 'FRONT', 'RIGHT'])
const movement = z.enum(['STOP', 'FORWARD', 'LEFT', 'RIGHT', 'REVERSE'])
const mode = z.enum(['STANDBY', 'AUTOMATIC', 'MANUAL'])
const angle = z.number().int().min(0).max(180)
const sensor = z.number().int().min(0).max(1023)
const timestamp = z.iso.datetime({ offset: true }).transform(value => new Date(value))

export const telemetry = z.object({
  robotId: z.literal('001'),
  readingId: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  leftSensor: sensor, frontSensor: sensor, rightSensor: sensor,
  fireDetected: z.boolean(),
  direction,
  recordedAt: timestamp
}).refine(value => value.fireDetected ? value.direction !== 'NONE' : value.direction === 'NONE')
  .refine(value => value.recordedAt.getTime() <= Date.now() + 30_000)

export const robotReport = z.object({
  connected: z.boolean(), mode, movement, pumpOn: z.boolean(), servoAngle: angle,
  emergency: z.boolean(), reportedAt: timestamp
}).refine(value => Math.abs(Date.now() - value.reportedAt.getTime()) < 20_000)
  .refine(value => (!value.emergency && value.mode !== 'STANDBY') ||
    (value.movement === 'STOP' && !value.pumpOn))

export const acknowledgement = z.object({
  commandId: z.uuid(), accepted: z.boolean()
})

export const command = z.discriminatedUnion('type', [
  z.object({ type: z.literal('MOVEMENT'), value: z.object({ direction: movement }) }),
  z.object({ type: z.literal('PUMP'), value: z.object({ on: z.boolean() }) }),
  z.object({ type: z.literal('SERVO'), value: z.object({ angle }) }),
  z.object({ type: z.literal('MODE'), value: z.object({ mode }) }),
  z.object({ type: z.literal('EMERGENCY'), value: z.object({ active: z.boolean() }) })
])

export const target = z.object({ robotId: z.enum(['001', 'sim-001']).default('sim-001') })
export const page = target.extend({
  limit: z.coerce.number().int().min(1).max(250).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
  from: timestamp.optional(),
  to: timestamp.optional()
}).refine(value => !value.from || !value.to || value.from <= value.to)

export const simulationSettings = z.object({
  running: z.boolean().optional(),
  flame: direction.optional(),
  acknowledgement: z.enum(['normal', 'delayed', 'failed', 'expired']).optional()
}).strict()
