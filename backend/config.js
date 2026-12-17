import 'dotenv/config'
import { z } from 'zod'

const production = process.env.NODE_ENV === 'production'

const interval = (fallback) => z.coerce.number().int().min(250).max(60_000).default(fallback)

export const config = {
  port: z.coerce.number().int().min(0).max(65535).default(5001).parse(process.env.PORT),
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  production,
  localRegistration: !production && process.env.ALLOW_LOCAL_REGISTRATION === 'true',
  jwtSecret: process.env.JWT_SECRET || '',
  bootstrapToken: process.env.BOOTSTRAP_TOKEN || '',
  deviceKey: process.env.DEVICE_API_KEY || '',
  simulation: process.env.SIMULATION_ENABLED === 'true' ||
    (process.env.SIMULATION_ENABLED === undefined && process.env.NODE_ENV !== 'production'),
  simulationInterval: interval(5000).parse(process.env.SIMULATION_INTERVAL_MS),
  telemetryInterval: interval(5000).parse(process.env.TELEMETRY_INTERVAL_MS),
  freshness: 20_000,
  realRobot: '001',
  simulatorRobot: 'sim-001'
}
