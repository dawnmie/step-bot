import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import { proxyOmnaraRequest } from './server/omnara-proxy.mjs'

const ROOT = normalize(process.env.STEP_BOT_DIST || fileURLToPath(new URL('./dist/', import.meta.url)))
const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST || '0.0.0.0'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
}

function safePath(urlPath) {
  let decoded
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  const requested = decoded === '/' ? '/index.html' : decoded
  const full = normalize(join(ROOT, requested))
  const rootPrefix = ROOT.endsWith(sep) ? ROOT : ROOT + sep
  if (full !== ROOT && !full.startsWith(rootPrefix)) return null
  return full
}

async function sendFile(res, filePath) {
  const info = await stat(filePath).catch(() => null)
  if (!info?.isFile()) return false
  res.writeHead(200, {
    'content-type': MIME[extname(filePath)] || 'application/octet-stream',
    'cache-control': 'no-cache',
  })
  createReadStream(filePath).pipe(res)
  return true
}

function logResult(method, pathname, status) {
  console.log(`${method} ${pathname.split('?')[0]} ${status}`)
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  try {
    if (url.pathname === '/omnara-api' || url.pathname.startsWith('/omnara-api/')) {
      const request = new Request(`http://127.0.0.1${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req,
        duplex: 'half',
      })
      const upstream = await proxyOmnaraRequest(request)
      if (!upstream) {
        res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' })
        res.end('{"error":"not_found"}')
        return
      }
      const headers = Object.fromEntries(upstream.headers)
      res.writeHead(upstream.status, headers)
      logResult(req.method || 'GET', url.pathname, upstream.status)
      if (upstream.body) Readable.fromWeb(upstream.body).pipe(res)
      else res.end()
      return
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('方法不允许')
      return
    }

    const filePath = safePath(url.pathname)
    if (filePath && (await sendFile(res, filePath))) {
      logResult(req.method || 'GET', url.pathname, 200)
      return
    }
    const indexPath = safePath('/index.html')
    if (indexPath && (await sendFile(res, indexPath))) {
      logResult(req.method || 'GET', url.pathname, 200)
      return
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('找不到页面')
    logResult(req.method || 'GET', url.pathname, 404)
  } catch {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    }
    res.end('{"error":"proxy_failed","code":"upstream_unavailable"}')
    logResult(req.method || 'GET', url.pathname, 502)
  }
})

server.requestTimeout = 0
server.headersTimeout = 0
server.timeout = 0

server.listen(PORT, HOST, () => {
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : PORT
  console.log(`listening ${port}`)
})
