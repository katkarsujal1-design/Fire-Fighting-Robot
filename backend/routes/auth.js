import { Router } from 'express'
import bcrypt from 'bcrypt'
import { z } from 'zod'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { authenticate, createToken, publicUser, secretMatches } from '../middleware/auth.js'
import { ApiError, validate } from '../utils/errors.js'

const password = z.string().min(12).refine(value => Buffer.byteLength(value) <= 72)
const email = z.email().max(254).transform(value => value.toLowerCase())
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{3,32}$/)
const register = z.object({
  username,
  email,
  password
})
const login = z.union([z.object({ username, password }), z.object({ email, password })])
const dummyHash = await bcrypt.hash('invalid-account-check', 12)

export const auth = Router()

auth.post('/register', async (req, res) => {
  const token = req.get('x-bootstrap-token')
  const invited = config.bootstrapToken.length >= 32 && secretMatches(token, config.bootstrapToken)
  const localSignup = config.localRegistration && token === undefined &&
    req.socket.remoteAddress === '127.0.0.1' && (!req.get('origin') || req.get('origin') === config.origin)
  if (!invited && !localSignup) throw new ApiError(403, 'Registration is restricted on this server.')
  const { username, email, password } = validate(register, req.body)
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await prisma.$transaction(async tx => {
    const role = invited && await tx.user.count({ where: { role: 'ADMIN' } }) === 0 ? 'ADMIN' : 'VIEWER'
    return tx.user.create({ data: { username, email, passwordHash, role }, select: publicUser })
  }, { isolationLevel: 'Serializable' })
  res.status(201).json({ user })
})

auth.post('/login', async (req, res) => {
  const credentials = validate(login, req.body)
  const where = 'username' in credentials ? { username: credentials.username } : { email: credentials.email }
  const user = await prisma.user.findUnique({ where })
  const matches = await bcrypt.compare(credentials.password, user?.passwordHash ?? dummyHash)
  if (!user || !matches) throw new ApiError(401, 'Invalid credentials.')
  const { id, username, email, role } = user
  res.json({ token: createToken(user), user: { id, username, email, role } })
})

auth.get('/me', authenticate, (req, res) => res.json({ user: req.user }))
