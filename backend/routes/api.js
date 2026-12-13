import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { admin, authenticate, deviceAuth } from '../middleware/auth.js'
import { validate, ApiError } from '../utils/errors.js'
import { command, page, simulationSettings, target, telemetry } from '../validators/robot.js'
import { ingest, statusView } from '../services/telemetry.js'
import { submitCommand } from '../services/commands.js'
import { auth } from './auth.js'

const limiter = (limit, windowMs) => rateLimit({
  limit, windowMs, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Too many requests. Try again shortly.' }
})

export function api(services) {
  const router = Router()

  router.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.json({ message: 'Backend connected successfully!', status: 'online' })
    } catch {
      res.status(503).json({ message: 'Database unavailable.', status: 'degraded' })
    }
  })

  router.use('/auth', limiter(30, 15 * 60_000), auth)
  router.post('/device/telemetry', limiter(300, 60_000), deviceAuth, async (req, res) => {
    const result = await ingest(validate(telemetry, req.body), services.io)
    res.status(result.stored ? 201 : 200).json({ stored: result.stored, duplicate: result.duplicate })
  })

  router.use(limiter(240, 60_000), authenticate)

  router.get('/robot/status', async (req, res) => {
    const { robotId } = validate(target, req.query)
    const result = await prisma.robotStatus.findUnique({ where: { robotId } })
    if (!result) throw new ApiError(404, 'Robot unavailable.')
    res.json({ ...statusView(result),
      commandTransport: (robotId === config.simulatorRobot ? services.simulator : services.broker).available() })
  })

  router.get('/sensors/latest', async (req, res) => {
    const { robotId } = validate(target, req.query)
    res.json(await prisma.sensorReading.findFirst({
      where: { robotId }, orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }]
    }))
  })

  function history(path, model, date) {
    router.get(path, async (req, res) => {
      const { robotId, limit, offset, from, to } = validate(page, req.query)
      const records = await prisma[model].findMany({
        where: { robotId, [date]: { gte: from, lte: to } },
        orderBy: [{ [date]: 'desc' }, { id: 'desc' }],
        take: limit + 1, skip: offset
      })
      res.json({ items: records.slice(0, limit), hasMore: records.length > limit })
    })
  }

  history('/sensors/history', 'sensorReading', 'recordedAt')
  history('/robot/commands', 'controlCommand', 'createdAt')
  history('/incidents', 'fireIncident', 'detectedAt')
  history('/logs', 'systemLog', 'timestamp')

  router.post('/robot/commands', limiter(120, 60_000), admin, async (req, res) => {
    const { robotId } = validate(target, req.query)
    res.status(202).json(await submitCommand(services, robotId, req.user.id, validate(command, req.body)))
  })

  router.get('/analytics/summary', async (req, res) => {
    const { robotId } = validate(target, req.query)
    const where = { robotId }
    const [readings, incidents, commands, openIncidents] = await prisma.$transaction([
      prisma.sensorReading.count({ where }), prisma.fireIncident.count({ where }),
      prisma.controlCommand.count({ where }), prisma.fireIncident.count({ where: { ...where, status: 'OPEN' } })
    ])
    res.json({ readings, incidents, commands, openIncidents })
  })

  router.get('/simulation', (_req, res) => res.json(services.simulator.settings()))
  router.patch('/simulation', admin, async (req, res) => {
    if (!config.simulation) throw new ApiError(409, 'Simulation is disabled on this server.')
    res.json(await services.simulator.configure(validate(simulationSettings, req.body)))
  })

  router.use((_req, _res, next) => next(new ApiError(404, 'Endpoint not found.')))
  return router
}
