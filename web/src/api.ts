import type {
  ApiErrorBody,
  GeocodeResult,
  Health,
  LayersResponse,
  SummaryResponse,
  ZoneDetail,
  ZonesResponse,
} from './types'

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

interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: string
  headers?: Record<string, string>
  signal?: AbortSignal
}

async function request(path: string, options: RequestOptions): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, options)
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
  return response
}

async function getJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = { Accept: 'application/json', ...options.headers }
  return (await (await request(path, { ...options, headers })).json()) as T
}

export const getHealth = () => getJson<Health>('/health')
export const getLayers = () => getJson<LayersResponse>('/api/v1/layers')
/** Figures for the Overview and section pages (PRD 12.14). */
export const getSummary = () => getJson<SummaryResponse>('/api/v1/summary')
export type BBox = [west: number, south: number, east: number, north: number]

export const getZones = (bbox: BBox, layerId?: string, signal?: AbortSignal) => {
  const params = new URLSearchParams({ bbox: bbox.join(',') })
  if (layerId) params.set('layer', layerId)
  return getJson<ZonesResponse>(`/api/v1/zones?${params}`, { signal })
}

export const getZone = (id: string, signal?: AbortSignal) =>
  getJson<ZoneDetail>(`/api/v1/zones/${encodeURIComponent(id)}`, { signal })

/** A layer's full-resolution raster over bbox, as a PNG in Web Mercator (PRD 12.10). */
export async function getRasterImage(
  url: string,
  bbox: BBox,
  size: { width: number; height: number },
  signal?: AbortSignal,
): Promise<Blob> {
  const params = new URLSearchParams({
    bbox: bbox.join(','),
    width: String(size.width),
    height: String(size.height),
  })
  const headers = { Accept: 'image/png' }
  return (await request(`${url}?${params}`, { headers, signal })).blob()
}

// The API takes a bbox with an area, so a point becomes a box of about 0.2 m.
const POINT_HALF_DEG = 1e-6

export const getZonesAt = (lng: number, lat: number, signal?: AbortSignal) =>
  getZones(
    [lng - POINT_HALF_DEG, lat - POINT_HALF_DEG, lng + POINT_HALF_DEG, lat + POINT_HALF_DEG],
    undefined,
    signal,
  )

// POST, so the address travels in the body and never appears in a URL or an access log (#70).
export const geocode = (q: string) =>
  getJson<GeocodeResult>('/api/v1/geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q }),
  })
/** The signed-in account (PRD 12.8). */
export interface Account {
  email: string
  name: string
}

/** The signed-in account, or null when sign-in is off: the API then answers 404 here.
 * Throws ApiError 401 without a session. */
export async function getMe(): Promise<Account | null> {
  try {
    return await getJson<Account>('/api/v1/me')
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

/** What the sign-in screen offers. Password sign-in is always there. */
export interface AuthConfig {
  google: boolean
}

export const getAuthConfig = () => getJson<AuthConfig>('/auth/config')

/** Google sign-in starts with a full page visit, not a fetch. */
export const GOOGLE_SIGN_IN_URL = `${API_BASE}/auth/google/login`

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw unreachable(0)
  }
  if (!response.ok) {
    let error: Partial<ApiErrorBody> | null = null
    try {
      error = (await response.json()) as Partial<ApiErrorBody>
    } catch {
      error = null
    }
    // The sign-in routes answer with messages written for the person signing in.
    if (error?.error) throw new ApiError(response.status, error.error.code, error.error.message)
    if ([502, 503, 504].includes(response.status)) throw unreachable(response.status)
    throw new ApiError(response.status, 'HTTP_ERROR', `Request to ${path} failed (${response.status}).`)
  }
  return (await response.json()) as T
}

export const signIn = (email: string, password: string) =>
  postJson<Account>('/auth/login', { email, password })

export interface SignUp {
  name: string
  email: string
  password: string
  invite_code: string
}

export const signUp = (fields: SignUp) => postJson<Account>('/auth/signup', fields)

/** Finishes a new Google account with an invite code, after the Google step. */
export const completeGoogleSignIn = (inviteCode: string) =>
  postJson<Account>('/auth/google/complete', { invite_code: inviteCode })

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
