const status = document.querySelector('#connection-status')
const button = document.querySelector('#check-connection')

async function checkConnection() {
  button.disabled = true
  status.textContent = 'Checking connection…'
  status.dataset.state = 'checking'

  try {
    const response = await fetch('/api/health', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000)
    })

    if (!response.ok || (await response.json()).status !== 'online') {
      throw new Error('Backend is unavailable')
    }

    status.textContent = 'Backend online'
    status.dataset.state = 'online'
  } catch {
    status.textContent = 'Backend unavailable. Start it and check again.'
    status.dataset.state = 'offline'
  } finally {
    button.disabled = false
  }
}

button.addEventListener('click', checkConnection)
checkConnection()
