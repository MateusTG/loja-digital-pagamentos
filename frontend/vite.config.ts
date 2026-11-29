/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Em desenvolvimento, /api vai para o back-end pelo proxy do Vite: mesma origem, sem CORS.
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3333'

  return {
    plugins: [react(), tailwindcss()],
    test: {
      include: ['src/**/*.test.ts'],
      environment: 'node',
    },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/health': { target: apiTarget, changeOrigin: true },
      },
    },
  }
})
