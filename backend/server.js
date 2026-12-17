import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { config } from './config.js'
import { prisma } from './database/client.js'
import { tokenUser } from './middleware/auth.js'
import { api } from './routes/api.js'
import { expireCommands } from './services/commands.js'
import { createBroker } from './services/mqtt.js'
import { createSimulator } from './simulator/index.js'
import { handleError } from './utils/errors.js'

const app = express()
if (config.production) app.set('trust proxy', 1)
app.use(cors({ origin: config.origin, allowedHeaders: ['Content-Type', 'Authorization', 'X-Bootstrap-Token', 'X-Device-Key'] }))
app.use(helmet())
app.use(express.json({ limit: '16kb' }))

const server = createServer(app)
const io = new Server(server, {
  cors: { origin: config.origin },
  allowRequest: (req, callback) => callback(null, !req.headers.origin || req.headers.origin === config.origin)
})

let apiRoutes
app.use('/api', (req, res, next) => {
  if (!apiRoutes) return res.status(503).json({ error: 'Backend is starting.' })
  return apiRoutes(req, res, next)
})
app.use(handleError)

io.use(async (socket, next) => {
  try {
    if (!apiRoutes) return next(new Error('Backend is starting.'))
    socket.data.user = await tokenUser(socket.handshake.auth.token)
    next()
  } catch {
    next(new Error('Authentication required.'))
  }
})

io.on('connection', (socket) => {
  const recheck = setInterval(async () => {
    try {
      await tokenUser(socket.handshake.auth.token)
    } catch {
      socket.disconnect(true)
    }
  }, 30_000)
  socket.once('disconnect', () => clearInterval(recheck))
})

let simulator
let broker
let expiry
let expiring = false
let stopping = false

async function dispose() {
  if (stopping) return
  stopping = true
  clearInterval(expiry)
  simulator?.close()
  broker?.close()
  await io.close()
  await prisma.$disconnect()
}

try {
  // Reserve the port before a duplicate process can modify the simulator's database state.
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(config.port, config.localRegistration ? '127.0.0.1' : '0.0.0.0', () => {
      server.off('error', reject)
      resolve()
    })
  })
  simulator = await createSimulator(io)
  broker = createBroker(io)
  apiRoutes = api({ io, simulator, broker })
  expiry = setInterval(async () => {
    if (expiring) return
    expiring = true
    try {
      await expireCommands(io)
    } catch {
      console.error('Command expiration failed.')
    } finally {
      expiring = false
    }
  }, 1000)
  console.log(`Server running on port ${server.address().port}`)
  process.once('SIGINT', dispose)
  process.once('SIGTERM', dispose)
} catch (error) {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${config.port} is already in use. Set PORT to a free port and restart the server.`
    : 'Backend startup failed: ' + (error.code || error.name || 'unknown'))
  process.exitCode = 1
  await dispose()
}
