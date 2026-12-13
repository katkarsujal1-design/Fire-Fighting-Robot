import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

async function waitFor(check, label) {
  for (let attempt = 0; attempt < 70; attempt++) {
    try {
      const result = await check()
      if (result) return result
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 150))
  }
  assert.fail('Timed out waiting for ' + label)
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode) return
  const exited = once(child, 'exit')
  child.kill()
  await exited
}

export async function browserSmoke({ browser, backend, origin, account }) {
  const profile = await mkdtemp(join(tmpdir(), 'robot-browser-test-'))
  const viteScript = "import { createServer } from 'vite'; " +
    "const server = await createServer({ cacheDir: process.argv[2], " +
    "server: { host: 'localhost', port: Number(process.argv[1]), strictPort: true } }); " +
    "await server.listen();"
  const frontend = spawn(process.execPath, ['--input-type=module', '-e', viteScript,
    new URL(origin).port, join(profile, 'vite')
  ], { cwd: '../frontend', env: { ...process.env, BACKEND_URL: backend }, windowsHide: true, stdio: 'ignore' })
  const edge = spawn(browser, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' })
  let socket
  try {
    await waitFor(async () => (await fetch(origin + '/api/health')).ok, 'frontend proxy')
    const debugFile = join(profile, 'DevToolsActivePort')
    const port = await waitFor(async () => (await readFile(debugFile, 'utf8')).split(/\r?\n/)[0], 'browser debugger')
    const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
    socket = new WebSocket(pages.find(item => item.type === 'page').webSocketDebuggerUrl)
    await once(socket, 'open')
    let sequence = 0
    const pending = new Map()
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data)
      if (!pending.has(message.id)) return
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
    })
    const devtools = (method, params) => new Promise((resolve, reject) => {
      const id = ++sequence
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
    const evaluate = async (expression) => {
      const result = await devtools('Runtime.evaluate', { expression, returnByValue: true })
      if (result.exceptionDetails) throw new Error('Browser evaluation failed')
      return result.result?.value
    }
    await devtools('Page.navigate', { url: origin })
    await waitFor(() => evaluate("document.querySelector('input[name=email]') !== null"), 'login form')
    await evaluate(`(() => {
      document.querySelector('input[name=email]').value = ${JSON.stringify(account.email)};
      document.querySelector('input[name=password]').value = ${JSON.stringify(account.password)};
      document.querySelector('form').requestSubmit();
    })()`)
    await waitFor(() => evaluate("document.querySelector('h1')?.textContent === 'Dashboard' && !!document.querySelector('canvas')"), 'dashboard chart')
    await waitFor(() => evaluate("document.querySelector('.status.online') !== null"), 'online simulation')
    await evaluate("document.querySelector('[aria-label=\"Switch color theme\"]').click()")
    assert.equal(await evaluate("document.querySelector('.app').dataset.theme"), 'light')
    await devtools('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await evaluate("document.querySelector('[aria-label=\"Toggle navigation\"]').click()")
    await evaluate("document.querySelector('a[href=\"#/history\"]').click()")
    await waitFor(() => evaluate("document.querySelector('h1')?.textContent === 'Sensor history' && !!document.querySelector('canvas')"), 'mobile sensor history')
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
    await evaluate("document.querySelector('[aria-label=\"Toggle navigation\"]').click()")
    await evaluate("document.querySelector('[aria-label=\"Sign out\"]').click()")
    await waitFor(() => evaluate("document.querySelector('input[name=email]') !== null"), 'logout')
  } finally {
    socket?.close()
    await Promise.all([stop(edge), stop(frontend)])
  }
}
