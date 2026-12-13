import { timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { ApiError } from '../utils/errors.js'

export const publicUser = { id: true, username: true, email: true, role: true }

export function secretMatches(provided, expected) {
  if (!provided || !expected) return false
  const actualBytes = Buffer.from(provided)
  const expectedBytes = Buffer.from(expected)
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes)
}

function requireSecret() {
  if (Buffer.byteLength(config.jwtSecret) < 32) {
    throw new ApiError(503, 'Authentication needs a configured JWT secret.')
  }
}

export function createToken(user) {
  requireSecret()
  return jwt.sign({}, config.jwtSecret, {
    subject: user.id, issuer: 'fire-robot', audience: 'dashboard', algorithm: 'HS256', expiresIn: '1h'
  })
}

export async function tokenUser(token) {
  requireSecret()
  let subject
  try {
    subject = jwt.verify(token || '', config.jwtSecret, {
      issuer: 'fire-robot', audience: 'dashboard', algorithms: ['HS256']
    }).sub
  } catch {
    throw new ApiError(401, 'Sign in to continue.')
  }
  const user = await prisma.user.findUnique({ where: { id: subject }, select: publicUser })
  if (!user) throw new ApiError(401, 'Sign in to continue.')
  return user
}

export async function authenticate(req, _res, next) {
  req.user = await tokenUser(req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1])
  next()
}

export function admin(req, _res, next) {
  if (req.user.role !== 'ADMIN') throw new ApiError(403, 'Administrator access required.')
  next()
}

export function deviceAuth(req, _res, next) {
  if (config.deviceKey.length < 32 || !secretMatches(req.get('x-device-key'), config.deviceKey)) {
    throw new ApiError(401, 'Device authentication failed.')
  }
  next()
}
