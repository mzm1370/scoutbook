import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@web': path.resolve(root, 'src'),
    },
  },
  server: {
    port: 5173,
    allowedHosts: [
      'scoutbook.apk-group.net',
      'www.scoutbook.apk-group.net',
    ],
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        // Grok Suggest can exceed default ~60s when reasoning runs high
        timeout: 120_000,
        proxyTimeout: 120_000,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
    },
  },
})
