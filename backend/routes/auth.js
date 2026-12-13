import { Router } from 'express'
import bcrypt from 'bcrypt'
import { z } from 'zod'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { authenticate, createToken, publicUser, secretMatches } from '../middleware/auth.js'
import { ApiError, validate } from '../utils/errors.js'

const password = z.string().min(12).refine(value => Buffer.byteLength(value) <= 72)
const email = z.email().max(254).transform(value => value.toLowerCase())
const register = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{3,32}$/),
  email,
  password
})
const login = z.object({ email, password })
const dummyHash = await bcrypt.hash('invalid-account-check', 12)

export const auth = Router()

auth.post('/register', async (req, res) => {
  if (config.bootstrapToken.length < 32 || !secretMatches(req.get('x-bootstrap-token'), config.bootstrapToken)) {
    throw new ApiError(403, 'Registration is restricted.')
  }
  const { username, email, password } = validate(register, req.body)
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await prisma.$transaction(async tx => {
    const role = await tx.user.count() === 0 ? 'ADMIN' : 'VIEWER'
    return tx.user.create({ data: { username, email, passwordHash, role }, select: publicUser })
  }, { isolationLevel: 'Serializable' })
  res.status(201).json({ user })
})

auth.post('/login', async (req, res) => {
  const { email, password } = validate(login, req.body)
  const user = await prisma.user.findUnique({ where: { email } })
  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash)
  if (!user || !matches) throw new ApiError(401, 'Invalid credentials.')
  const { id, username, role } = user
  res.json({ token: createToken(user), user: { id, username, email, role } })
})

auth.get('/me', authenticate, (req, res) => res.json({ user: req.user }))
