import mqtt from 'mqtt'
import { config } from '../config.js'
import { prisma } from '../database/client.js'
import { acknowledgement, robotReport } from '../validators/robot.js'
import { settle } from './commands.js'
import { statusView } from './telemetry.js'

export function createBroker(io) {
  const base = 'robot/' + config.realRobot + '/'
  const enabled = Boolean(process.env.MQTT_URL && process.env.MQTT_USERNAME && process.env.MQTT_PASSWORD)
  const commandEnabled = process.env.HARDWARE_CONTROL_ENABLED === 'true'
  if (!enabled || !/^mqtts:\/\//i.test(process.env.MQTT_URL)) {
    return { available: () => false, dispatch: async () => { throw new Error('MQTT unavailable') }, close() {} }
  }

  const url = new URL(process.env.MQTT_URL)
  if (url.username || url.password || (url.port && url.port !== '8883')) {
    throw new Error('MQTT_URL must use mqtts on port 8883 with separate credentials.')
  }

  const client = mqtt.connect(url.href, {
    port: 8883, username: process.env.MQTT_USERNAME, password: process.env.MQTT_PASSWORD,
    ca: process.env.MQTT_CA || undefined,
    protocolVersion: 5, reconnectPeriod: 3000, clean: true, rejectUnauthorized: true, queueQoSZero: false
  })

  client.on('connect', () => {
    client.subscribe({ [base + 'status']: { qos: 1 }, [base + 'ack']: { qos: 1 } }, (error) => {
      if (error) console.error('MQTT subscription failed.')
    })
  })
  client.on('error', () => console.error('MQTT connection error.'))
  client.on('close', () => {
    const robotId = config.realRobot
    prisma.robotStatus.update({ where: { robotId }, data: { connected: false } })
      .then(() => io.emit('robot:connection', { robotId, connected: false }))
      .catch(() => console.error('MQTT connection status update failed.'))
  })

  async function receive(topic, packet, retained) {
    if (packet.length > 2048) return
    const data = JSON.parse(packet.toString())
    if (topic === base + 'status') {
      if (!retained && data?.connected === false && Object.keys(data).length === 1) {
        const robotId = config.realRobot
        await prisma.robotStatus.update({ where: { robotId }, data: { connected: false } })
        io.emit('robot:connection', { robotId, connected: false })
        return
      }
      const reporting = robotReport.safeParse(data)
      if (!reporting.success || (retained && reporting.data.connected)) return
      const { reportedAt, ...state } = reporting.data
      const robotId = config.realRobot
      const result = await prisma.robotStatus.updateMany({
        where: { robotId, OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: reportedAt } }] },
        data: { ...state, lastSeenAt: reportedAt }
      })
      if (result.count) io.emit('robot:status', statusView({ robotId, ...state, lastSeenAt: reportedAt }))
    } else if (topic === base + 'ack' && !retained) {
      const ack = acknowledgement.safeParse(data)
      if (!ack.success) return
      await settle(io, config.realRobot, ack.data.commandId,
        ack.data.accepted ? 'ACKNOWLEDGED' : 'REJECTED', ack.data.accepted ? undefined : 'Robot rejected command.')
    }
  }

  client.on('message', (topic, packet, metadata) => {
    receive(topic, packet, metadata.retain).catch(() => console.error('MQTT message handling failed.'))
  })

  async function dispatch(command) {
    if (!commandEnabled || !client.connected || command.robotId !== config.realRobot) {
      throw new Error('Robot command transport is unavailable.')
    }
    const remaining = command.expiresAt.getTime() - Date.now()
    if (remaining <= 0) throw new Error('Command expired')
    // QoS 0 and no queue avoid replaying actuator commands after reconnect.
    await client.publishAsync(base + command.type.toLowerCase(), JSON.stringify({
      commandId: command.id, robotId: command.robotId, type: command.type, value: command.value,
      issuedAt: command.createdAt, expiresAt: command.expiresAt
    }), { qos: 0, retain: false, properties: { messageExpiryInterval: Math.ceil(remaining / 1000) } })
  }

  return { available: () => commandEnabled && client.connected, dispatch, close: () => client.end(true) }
}
