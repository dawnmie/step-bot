const HOSTED_API = 'https://api.omnara.com/v1'

/**
 * Browser shells cannot call the hosted API directly: OPTIONS preflight
 * returns 401 and no Access-Control-Allow-Origin. The default base URL is the
 * same-origin `/omnara-api` proxy (Vite in dev, demo-server locally, and a
 * Vercel external rewrite on a Hobby preview). A native shell can set
 * VITE_OMNARA_BASE_URL to the hosted API, since it has no CORS restriction.
 * Leave that variable unset on Vercel so the preview keeps using the proxy.
 */
export function omnaraBaseUrl(): string {
  const override = import.meta.env.VITE_OMNARA_BASE_URL?.trim()
  if (override) return override.replace(/\/$/, '')
  return '/omnara-api'
}

export const hostedOmnaraApi = HOSTED_API
