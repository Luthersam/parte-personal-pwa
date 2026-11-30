import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

// Escribe en el service worker la lista de archivos compilados, para que la app funcione sin señal
const sinSenal = () => ({
  name: 'sin-senal',
  apply: 'build' as const,
  closeBundle() {
    const archivos = readdirSync('dist/assets').map((f) => `/assets/${f}`)
    const version = createHash('sha256').update(archivos.join()).digest('hex').slice(0, 8)
    const sw = readFileSync('dist/service-worker.js', 'utf8')
      .replace("'parte-personal-dev'", `'parte-personal-${version}'`)
      .replace('const ARCHIVOS = [];', `const ARCHIVOS = ${JSON.stringify(archivos)};`)
    writeFileSync('dist/service-worker.js', sw)
  },
})

export default defineConfig({
  plugins: [react(), sinSenal()],
  server: {
    port: process.env.PORT ? parseInt(process.env.PORT) : 5173,
    strictPort: false,
  },
})
