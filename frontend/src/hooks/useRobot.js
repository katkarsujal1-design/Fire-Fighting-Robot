import { useCallback, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { apiFor, errorMessage, serverUrl } from '../services/api.js'

const initial = {
  status: null, readings: [], incidents: [], commands: [], summary: null,
  connected: false, loading: true, error: '', manualPumpStopped: false, awaitingReading: true
}

function addUnique(items, item, key = 'id', limit = 120) {
  return [item, ...items.filter(existing => existing[key] !== item[key])].slice(0, limit)
}

export function useRobot(token, robotId, onUnauthorized) {
  const api = useMemo(() => apiFor(token, robotId), [token, robotId])
  const [state, setState] = useState(initial)
  const [clock, setClock] = useState(Date.now)
  const patch = useCallback((update) => setState(current => ({ ...current, ...update(current) })), [])

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const abort = new AbortController()
    const update = (fn) => { if (!abort.signal.aborted) patch(fn) }
    async function refresh() {
      const signal = abort.signal
      const endpoints = ['/robot/status', '/sensors/history', '/incidents', '/robot/commands', '/analytics/summary']
      try {
        const [status, readings, incidents, commands, summary] = (await Promise.all(
          endpoints.map((path, i) => api.get(path, { signal, params: { limit: i === 1 ? 120 : 6 } }))
        )).map(response => response.data)
        update(current => ({
          status: new Date(current.status?.lastSeenAt || 0) > new Date(status.lastSeenAt || 0)
            ? { ...current.status, commandTransport: status.commandTransport }
            : status,
          readings: [...current.readings, ...readings.items.filter(item =>
            !current.readings.some(existing => existing.readingId === item.readingId))]
            .sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt)).slice(0, 120),
          incidents: [...current.incidents, ...incidents.items.filter(item => !current.incidents.some(existing => existing.id === item.id))].slice(0, 6),
          commands: [...current.commands, ...commands.items.filter(item => !current.commands.some(existing => existing.id === item.id))].slice(0, 6),
          summary, loading: false, error: ''
        }))
      } catch (error) {
        if (abort.signal.aborted) return
        if (error.response?.status === 401) onUnauthorized()
        else update(() => ({ loading: false, error: errorMessage(error) }))
      }
    }

    const socket = io(serverUrl || window.location.origin, { auth: { token } })
    void refresh()
    socket.on('connect', () => {
      update(() => ({ connected: true }))
      void refresh()
    })
    socket.on('disconnect', () => update(() => ({ connected: false, awaitingReading: true })))
    socket.on('connect_error', () => update(() => ({ connected: false, awaitingReading: true })))
    socket.on('sensor:update', reading => {
      if (reading.robotId === robotId) update(current => ({
        readings: addUnique(current.readings, reading, 'readingId'), awaitingReading: false
      }))
    })
    socket.on('robot:status', status => {
      if (status.robotId !== robotId) return
      update(current => {
        const manualSimulator = robotId === 'sim-001' && status.connected && status.mode === 'MANUAL'
        return {
          status: { ...current.status, ...status },
          awaitingReading: current.awaitingReading || status.connected === false,
          manualPumpStopped: manualSimulator && !status.pumpOn &&
            (current.status?.pumpOn === true || current.manualPumpStopped)
        }
      })
    })
    socket.on('robot:connection', event => {
      if (event.robotId === robotId && !event.connected) {
        update(current => ({ status: { ...current.status, connected: false }, awaitingReading: true }))
      }
      if (event.robotId === robotId) void refresh()
    })
    socket.on('incident:detected', incident => {
      if (incident.robotId === robotId) update(current => ({ incidents: addUnique(current.incidents, incident, 'id', 6) }))
    })
    const commandUpdate = (item) => {
      if (item.robotId === robotId) update(current => ({ commands: addUnique(current.commands, item, 'id', 6) }))
    }
    socket.on('command:ack', commandUpdate)
    socket.on('command:failed', commandUpdate)
    return () => {
      abort.abort()
      socket.disconnect()
    }
  }, [api, onUnauthorized, patch, robotId, token])

  const online = state.connected && state.status?.connected &&
    clock - new Date(state.status.lastSeenAt).getTime() < 20_000
  // A fresh transport status alone cannot make a pre-disconnect reading live again.
  const live = online && !state.awaitingReading && Boolean(state.readings[0]) &&
    clock - new Date(state.readings[0].recordedAt).getTime() < 20_000

  async function send(type, value) {
    const { data } = await api.post('/robot/commands', { type, value })
    patch(current => ({
      commands: current.commands.some(item => item.id === data.id)
        ? current.commands : addUnique(current.commands, data, 'id', 6)
    }))
    return data
  }

  return { ...state, api, online, live, send }
}
