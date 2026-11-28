import { proxyOmnaraRequest } from '../server/omnara-proxy.mjs'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/omnara-api' || url.pathname.startsWith('/omnara-api/')) {
      try {
        const upstream = await proxyOmnaraRequest(request)
        return upstream ?? new Response('{"error":"not_found"}', { status: 404 })
      } catch {
        return new Response('{"error":"proxy_failed","code":"upstream_unavailable"}', {
          status: 502,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
        })
      }
    }
    return env.ASSETS.fetch(request)
  },
}
