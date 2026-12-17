import axios from 'axios'

export const serverUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')
export const request = axios.create({ baseURL: serverUrl + '/api', timeout: 20_000 })

export function apiFor(token, robotId) {
  return axios.create({
    baseURL: serverUrl + '/api',
    timeout: 20_000,
    headers: { Authorization: 'Bearer ' + token },
    params: { robotId }
  })
}

export function errorMessage(error) {
  return error.response?.data?.error || 'The server is unavailable. Try again shortly.'
}

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium'
})
const timeOnly = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', timeStyle: 'medium', hourCycle: 'h23'
})

const dateOnly = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium'
})

export const formatDay = (value) => value ? dateOnly.format(new Date(value)) : '—'
export const formatDate = (value) => value ? dateTime.format(new Date(value)) : '—'
export const formatTime = (value) => value ? timeOnly.format(new Date(value)) : '—'
