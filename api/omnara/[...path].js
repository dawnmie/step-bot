import { proxyOmnaraRequest } from '../../server/omnara-proxy.mjs'

export const maxDuration = 10

async function fetch(request) {
  try {
    const upstream = await proxyOmnaraRequest(request)
    if (!upstream) {
      return new Response('{"error":"not_found"}', {
        status: 404,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      })
    }
    return upstream
  } catch {
    return new Response('{"error":"proxy_failed","code":"upstream_unavailable"}', {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
}

export default { fetch }
