import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type ProxyOptions } from 'vite'

// The hosted API answers OPTIONS with 401 and no Access-Control-Allow-Origin,
// so the browser cannot call it directly. This proxy is local only: the key
// stays in the browser and is forwarded to api.omnara.com, never to a server we run.
const omnaraProxy: Record<string, ProxyOptions> = {
  '/omnara-api': {
    target: 'https://api.omnara.com',
    changeOrigin: true,
    secure: true,
    rewrite: (path) => path.replace(/^\/omnara-api/, '/v1'),
    timeout: 0,
    proxyTimeout: 0,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 47321,
    strictPort: true,
    // Cursor opens the dev server through a changing preview hostname.
    allowedHosts: true,
    proxy: omnaraProxy,
  },
  preview: {
    host: '0.0.0.0',
    port: 47321,
    strictPort: true,
    allowedHosts: true,
    proxy: omnaraProxy,
  },
})
