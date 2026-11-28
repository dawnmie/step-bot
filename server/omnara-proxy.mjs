const FORWARDED_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'accept',
  'last-event-id',
  'idempotency-key',
]

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'retry-after',
  'www-authenticate',
  'content-disposition',
]

const PROXY_PREFIXES = ['/omnara-api', '/api/omnara']

export function omnaraUpstreamUrl(pathname, search = '') {
  const prefix = PROXY_PREFIXES.find((item) => pathname === item || pathname.startsWith(`${item}/`))
  if (!prefix) return null
  const rest = pathname.slice(prefix.length) || '/'
  if (!rest.startsWith('/') || rest.includes('\\') || rest.includes('://')) return null
  return `https://api.omnara.com/v1${rest}${search}`
}

export async function proxyOmnaraRequest(request, fetchImpl = fetch) {
  const url = new URL(request.url)
  const target = omnaraUpstreamUrl(url.pathname, url.search)
  if (!target) return null

  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }

  const method = request.method.toUpperCase()
  const init = { method, headers, redirect: 'manual' }
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = request.body
    if (typeof globalThis.process !== 'undefined') init.duplex = 'half'
  }

  const upstream = await fetchImpl(target, init)
  const outHeaders = new Headers({ 'cache-control': 'no-store' })
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) outHeaders.set(name, value)
  }
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders })
}
