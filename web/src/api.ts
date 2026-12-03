import type { ApiErrorBody, Health, LayersResponse, ZoneDetail, ZonesResponse } from './types'

// VITE_API_URL unset (default): same origin. Vite proxies /api and /health to the API in dev,
// and FastAPI serves the app in production. Set it to call an API on another origin directly,
// e.g. http://127.0.0.1:3000, and allow this origin in LANDCHECK_CORS_ORIGINS.
export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export const API_UNREACHABLE = 'API_UNREACHABLE'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function unreachable(status: number): ApiError {
  const where = API_BASE || 'this site (dev proxy to the API on PORT)'
  return new ApiError(
    status,
    API_UNREACHABLE,
    `Cannot reach the Land Check API at ${where}. Check that the API is running.`,
  )
}

async function getJson<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' } })
  } catch {
    // Network failure, refused connection or CORS rejection.
    throw unreachable(0)
  }
  if (!response.ok) {
    // Fail loudly: surface the API's error object instead of showing an empty map.
    let body: Partial<ApiErrorBody> | null = null
    try {
      body = (await response.json()) as Partial<ApiErrorBody>
    } catch {
      body = null
    }
    if (body?.error) throw new ApiError(response.status, body.error.code, body.error.message)
    // The API always answers with JSON, so a bare gateway error means the dev proxy or a
    // load balancer could not reach it.
    if ([502, 503, 504].includes(response.status)) throw unreachable(response.status)
    throw new ApiError(
      response.status,
      'HTTP_ERROR',
      `Request to ${path} failed (${response.status}).`,
    )
  }
  return (await response.json()) as T
}

export const getHealth = () => getJson<Health>('/health')
export const getLayers = () => getJson<LayersResponse>('/api/v1/layers')
export type BBox = [west: number, south: number, east: number, north: number]

export const getZones = (bbox: BBox, layerId?: string) => {
  const params = new URLSearchParams({ bbox: bbox.join(',') })
  if (layerId) params.set('layer', layerId)
  return getJson<ZonesResponse>(`/api/v1/zones?${params}`)
}

export const getZone = (id: string) =>
  getJson<ZoneDetail>(`/api/v1/zones/${encodeURIComponent(id)}`)

// The API takes a bbox with an area, so a point becomes a box of about 0.2 m.
const POINT_HALF_DEG = 1e-6

export const getZonesAt = (lng: number, lat: number) =>
  getZones([
    lng - POINT_HALF_DEG,
    lat - POINT_HALF_DEG,
    lng + POINT_HALF_DEG,
    lat + POINT_HALF_DEG,
  ])

/** The signed-in Google account (PRD 12.8). */
export interface Account {
  email: string
  name: string
}

/** The signed-in account, or null when sign-in is off: the API then answers 404 here.
 * Throws ApiError 401 without a session and 403 for an account no longer on the allowlist. */
export async function getMe(): Promise<Account | null> {
  try {
    return await getJson<Account>('/api/v1/me')
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

/** Google sign-in starts with a full page visit, not a fetch. */
export const SIGN_IN_URL = `${API_BASE}/auth/login`

/** Ends the session. Throws if the API did not confirm it. */
export async function signOut(): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/auth/logout`, { method: 'POST' })
  } catch {
    throw unreachable(0)
  }
  if (!response.ok) throw new ApiError(response.status, 'HTTP_ERROR', 'Sign-out failed.')
}
