import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The browser always calls the API at /api on its own origin. In development
// this proxy forwards those calls to FastAPI, and in production nginx does the
// same. The app therefore needs no API URL setting and no CORS.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [
    // Must come before the React plugin. It generates the typed route tree from
    // src/routes and splits each route into its own chunk.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Behind UTC on purpose. A date-only string parsed carelessly shows the
    // previous day here, so the date tests can fail for the right reason.
    env: { TZ: 'America/Los_Angeles' },
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
