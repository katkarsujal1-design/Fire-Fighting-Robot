export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function validate(schema, data) {
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new ApiError(400, 'Invalid request data.')
  return parsed.data
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: error.message })
  }
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return res.status(error.status).json({ error: 'Invalid request body.' })
  }
  if (error.code === 'P2002' || error.code === 'P2034') {
    return res.status(409).json({ error: 'Conflicting request. Check the submitted data or try again.' })
  }
  console.error('API request failed:', error.code || error.name || 'unknown')
  return res.status(500).json({ error: 'Internal server error.' })
}
