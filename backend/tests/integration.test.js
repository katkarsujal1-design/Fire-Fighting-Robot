import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import 'dotenv/config'
import { browserSmoke } from './browser-smoke.js'

const database = process.env.TEST_DATABASE_URL
const browser = process.env.TEST_EDGE_PATH
const frontendOrigin = 'http://localhost:55173'

test('database-backed API, simulation and authenticated Socket.IO', { skip: !database, timeout: 75_000 }, async () => {
  const url = new URL(database)
  assert.match(url.searchParams.get('schema') || '', /^robot_test_[a-z0-9_]+$/)
  const key = () => randomBytes(32).toString('hex')
  const env = {
    ...process.env, DATABASE_URL: database, DIRECT_URL: database,
    JWT_SECRET: key(), BOOTSTRAP_TOKEN: key(), DEVICE_API_KEY: key(),
    PORT: '0', FRONTEND_URL: frontendOrigin, SIMULATION_ENABLED: 'true', SIMULATION_INTERVAL_MS: '750',
    TELEMETRY_INTERVAL_MS: '1000', MQTT_URL: '', HARDWARE_CONTROL_ENABLED: 'false'
  }

  const prisma = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    env, encoding: 'utf8', timeout: 18_000
  })
  assert.equal(prisma.status, 0, 'Could not apply migrations to the isolated test schema')
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  const controller = new AbortController()
  let socket
  const statusEvents = []
  let serverErrors = ''
  child.stderr.on('data', chunk => { serverErrors += chunk })
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Backend startup timed out')), 10_000)
      child.once('exit', code => { clearTimeout(timer); reject(new Error('Backend exited: ' + code)) })
      child.stdout.on('data', (chunk) => {
        const match = chunk.toString().match(/Server running on port (\d+)/)
        if (match) { clearTimeout(timer); resolve(match[1]) }
      })
    })
    const origin = 'http://127.0.0.1:' + port
    const url = origin + '/api'
    let token
    async function call(path, { method = 'GET', body, headers = {}, expected = 200, authorized = true, query = '' } = {}) {
      const response = await fetch(url + path + query, {
        method, signal: controller.signal,
        headers: { 'Content-Type': 'application/json', ...(authorized && token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
      const data = await response.json()
      assert.equal(response.status, expected, path + ' returned ' + JSON.stringify(data))
      return data
    }

    assert.equal((await call('/health')).status, 'online')
    await call('/robot/status', { expected: 401 })
    const password = key()
    const account = (username) => ({ username, password, email: username + '@example.test' })
    const register = (name) => call('/auth/register', {
      method: 'POST', body: account(name), headers: { 'X-Bootstrap-Token': env.BOOTSTRAP_TOKEN }, expected: 201
    })
    assert.equal((await register('admin')).user.role, 'ADMIN')
    assert.equal((await register('viewer')).user.role, 'VIEWER')
    const login = async (name) => (await call('/auth/login', { method: 'POST', body: account(name) })).token
    token = await login('viewer')
    await call('/robot/commands', { method: 'POST', body: { type: 'MODE', value: { mode: 'MANUAL' } }, expected: 403 })
    token = await login('admin')
    assert.equal((await call('/auth/me')).user.role, 'ADMIN')
    if (browser) await browserSmoke({ browser, backend: origin, origin: frontendOrigin, account: account('admin') })
    await call('/robot/commands', { method: 'POST', body: { type: 'SERVO', value: { angle: 181 } }, expected: 400 })

    async function waitFor(predicate) {
      for (let i = 0; i < 40; i++) {
        if (await predicate()) return
        await new Promise(resolve => setTimeout(resolve, 180))
      }
      assert.fail('Timed out waiting for a state change')
    }

    socket = new WebSocket(origin.replace('http', 'ws') + '/socket.io/?EIO=4&transport=websocket')
    let accepted = false
    let sensorEvent = false
    socket.addEventListener('message', ({ data }) => {
      if (data.startsWith('0')) socket.send('40' + JSON.stringify({ token }))
      if (data === '2') socket.send('3')
      if (data.startsWith('40')) accepted = true
      if (data.startsWith('42["sensor:update"')) sensorEvent = true
      if (data.startsWith('42["robot:status"')) statusEvents.push(JSON.parse(data.slice(2))[1])
    })
    const unauthorizedSocket = new WebSocket(origin.replace('http', 'ws') + '/socket.io/?EIO=4&transport=websocket')
    let rejected = false
    unauthorizedSocket.addEventListener('message', ({ data }) => {
      if (data.startsWith('0')) unauthorizedSocket.send('40{}')
      if (data.startsWith('44')) { rejected = true; unauthorizedSocket.close() }
    })
    try {
      await waitFor(() => accepted && rejected && sensorEvent).catch(() => {
        assert.fail('Socket results: ' + JSON.stringify({ accepted, rejected, sensorEvent, serverErrors }))
      })
    } finally {
      unauthorizedSocket.close()
    }
    await waitFor(async () => (await call('/robot/status')).connected)
    const command = (type, value) => call('/robot/commands', { method: 'POST', body: { type, value }, expected: 202 })
    await command('MODE', { mode: 'MANUAL' })
    await waitFor(async () => (await call('/robot/status')).mode === 'MANUAL')
    await command('MOVEMENT', { direction: 'FORWARD' })
    await waitFor(async () => (await call('/robot/status')).movement === 'FORWARD')
    await waitFor(async () => (await call('/robot/status')).movement === 'STOP')
    await command('PUMP', { on: true })
    await waitFor(async () => (await call('/robot/status')).pumpOn)
    await waitFor(async () => !(await call('/robot/status')).pumpOn)
    await command('EMERGENCY', { active: true })
    await waitFor(async () => (await call('/robot/status')).emergency)
    await call('/robot/commands', { method: 'POST', body: { type: 'PUMP', value: { on: true } }, expected: 409 })
    await command('EMERGENCY', { active: false })
    await waitFor(async () => !(await call('/robot/status')).emergency)
    await command('MODE', { mode: 'AUTOMATIC' })
    await waitFor(async () => (await call('/robot/status')).mode === 'AUTOMATIC')
    async function assertAutomaticPumpHolds() {
      const start = statusEvents.length
      await new Promise(resolve => setTimeout(resolve, 2300))
      assert.equal((await call('/robot/status')).pumpOn, true)
      assert.equal((await call('/sensors/latest')).fireDetected, true)
      assert.ok(statusEvents.slice(start).every(event => event.pumpOn), 'Pump must stay on while the flame is in front')
    }
    await call('/simulation', { method: 'PATCH', body: { flame: 'FRONT' } })
    await waitFor(async () => (await call('/robot/status')).pumpOn)
    await assertAutomaticPumpHolds()
    await call('/simulation', { method: 'PATCH', body: { flame: 'NONE' } })
    await waitFor(async () => !(await call('/robot/status')).pumpOn)
    await waitFor(async () => (await call('/incidents')).items.some(item => item.status === 'CLOSED'))
    for (const direction of ['LEFT', 'RIGHT']) {
      const start = statusEvents.length
      await call('/simulation', { method: 'PATCH', body: { flame: direction } })
      await waitFor(() => statusEvents.slice(start).some(event => event.pumpOn))
      const events = statusEvents.slice(start)
      const turn = events.findIndex(event => event.movement === direction)
      const spray = events.findIndex(event => event.pumpOn)
      assert.ok(turn >= 0 && spray > turn, 'Expected a side turn before spraying')
      assert.equal(events[turn].pumpOn, false)
      assert.equal(events[spray].movement, 'STOP')
      assert.equal((await call('/sensors/latest')).direction, 'FRONT')
      assert.equal((await call('/simulation')).flame, direction)
      await waitFor(async () => (await call('/incidents')).items.some(item =>
        item.direction === direction && item.status === 'OPEN' && item.pumpOn))
      await assertAutomaticPumpHolds()
      await call('/simulation', { method: 'PATCH', body: { flame: 'NONE' } })
      await waitFor(async () => !(await call('/robot/status')).pumpOn)
    }
    const canceledTurn = statusEvents.length
    await call('/simulation', { method: 'PATCH', body: { flame: 'LEFT' } })
    await call('/simulation', { method: 'PATCH', body: { flame: 'NONE' } })
    await new Promise(resolve => setTimeout(resolve, 800))
    assert.ok(statusEvents.slice(canceledTurn).some(event => event.movement === 'LEFT'))
    assert.ok(statusEvents.slice(canceledTurn).every(event => !event.pumpOn), 'A cleared flame must not trigger the pump')
    await call('/simulation', { method: 'PATCH', body: { flame: 'FRONT' } })
    await waitFor(async () => (await call('/robot/status')).pumpOn)
    await command('EMERGENCY', { active: true })
    await waitFor(async () => {
      const status = await call('/robot/status')
      return status.emergency && !status.pumpOn
    })
    await command('EMERGENCY', { active: false })
    await waitFor(async () => !(await call('/robot/status')).emergency)
    await command('MODE', { mode: 'AUTOMATIC' })
    await waitFor(async () => (await call('/robot/status')).pumpOn)
    await command('MODE', { mode: 'STANDBY' })
    await waitFor(async () => {
      const status = await call('/robot/status')
      return status.mode === 'STANDBY' && !status.pumpOn
    })
    await command('MODE', { mode: 'AUTOMATIC' })
    await waitFor(async () => (await call('/robot/status')).pumpOn)
    await call('/simulation', { method: 'PATCH', body: { running: false } })
    const stopped = await call('/robot/status')
    assert.equal(stopped.pumpOn, false)
    assert.equal(stopped.connected, false)
    await call('/simulation', { method: 'PATCH', body: { running: true, flame: 'NONE' } })
    await waitFor(async () => (await call('/robot/status')).connected)
    await call('/simulation', { method: 'PATCH', body: { acknowledgement: 'failed' } })
    const failed = await command('MODE', { mode: 'MANUAL' })
    await waitFor(async () => (await call('/robot/commands')).items.some(item =>
      item.id === failed.id && item.status === 'FAILED'))
    await call('/simulation', { method: 'PATCH', body: { acknowledgement: 'delayed' } })
    const delayed = await command('MODE', { mode: 'STANDBY' })
    assert.equal(delayed.status, 'PENDING')
    await waitFor(async () => (await call('/robot/commands')).items.some(item =>
      item.id === delayed.id && item.status === 'ACKNOWLEDGED'))
    await call('/simulation', { method: 'PATCH', body: { acknowledgement: 'expired', flame: 'LEFT' } })
    const pending = await command('MODE', { mode: 'MANUAL' })
    await waitFor(async () => (await call('/robot/commands')).items.some(item =>
      item.id === pending.id && item.status === 'EXPIRED'))
    assert.ok((await call('/incidents')).items.some(item => item.direction === 'LEFT'))
    assert.ok((await call('/logs')).items.length)
    assert.ok((await call('/analytics/summary')).readings)
    await call('/simulation', { method: 'PATCH', body: { running: false } })
    assert.equal((await call('/robot/status')).connected, false)

    const reading = { robotId: '001', readingId: randomUUID(), leftSensor: 821, frontSensor: 89,
      rightSensor: 920, fireDetected: true, direction: 'FRONT', recordedAt: new Date().toISOString() }
    const packet = { method: 'POST', body: reading, authorized: false }
    await call('/device/telemetry', { ...packet, expected: 401 })
    const headers = { 'X-Device-Key': env.DEVICE_API_KEY }
    assert.equal((await call('/device/telemetry', { ...packet, headers, expected: 201 })).stored, true)
    assert.equal((await call('/device/telemetry', { ...packet, headers })).duplicate, true)
    assert.equal((await call('/sensors/history', { query: '?robotId=001' })).items.length, 1)
    assert.equal((await call('/sensors/latest', { query: '?robotId=001' })).readingId, reading.readingId)
    await call('/robot/commands', { method: 'POST', query: '?robotId=001',
      body: { type: 'MODE', value: { mode: 'MANUAL' } }, expected: 409 })
  } finally {
    controller.abort()
    socket?.close()
    if (child.exitCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
  }
})
