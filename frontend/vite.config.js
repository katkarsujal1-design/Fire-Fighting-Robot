import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const frontend = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ command, mode }) => {
  const local = loadEnv(mode, frontend, 'BACKEND_')
  const backendUrl = local.BACKEND_URL || 'http://127.0.0.1:5001'
  return {
    base: command === 'build' ? '/Fire-Fighting-Robot/' : '/',
    plugins: [tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': backendUrl,
        '/socket.io': { target: backendUrl, ws: true }
      }
    }
  }
})
