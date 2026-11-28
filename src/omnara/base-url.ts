const HOSTED_API = 'https://api.omnara.com/v1'

/**
 * Browser shells cannot call the hosted API directly: OPTIONS preflight
 * returns 401 and no Access-Control-Allow-Origin. In this app the default
 * base URL is the local Vite proxy. A native shell can set
 * VITE_OMNARA_BASE_URL to the hosted API, since it has no CORS restriction.
 */
export function omnaraBaseUrl(): string {
  const override = import.meta.env.VITE_OMNARA_BASE_URL?.trim()
  if (override) return override.replace(/\/$/, '')
  return '/omnara-api'
}

export const hostedOmnaraApi = HOSTED_API
