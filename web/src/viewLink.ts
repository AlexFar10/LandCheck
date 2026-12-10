import type { Place } from './types'

/** The pages besides the map (#146). The map is the default and has no name in the link. */
export const PAGES = ['overview', 'flood', 'ground', 'vegetation', 'sources'] as const
export type Page = (typeof PAGES)[number]
const isPage = (value: string | null): value is Page => PAGES.includes(value as Page)

/** What the address bar remembers, so a reload or a shared link opens the same view.
 * It lives in the fragment (after #), which the browser never sends to the server, so the place
 * stays out of access logs (#70). A searched address's text is never stored, only its point. */
export interface ViewState {
  /** The selected place. */
  at: Place | null
  /** The selected zone, when the place was clicked inside one. */
  zone: { id: string; layerId: string } | null
  /** The layers on the map, when they differ from the default. Null: use the defaults. */
  layers: string[] | null
  /** Two layers shown side by side, left then right. Absent: no comparison. */
  compare?: [string, string]
  /** A page other than the map. Absent: the map. */
  page?: Page
}

const EMPTY: ViewState = { at: null, zone: null, layers: null }

function parsePlace(value: string | null): Place | null {
  if (!value) return null
  const parts = value.split(',')
  if (parts.length !== 2) return null
  const [lng, lat] = parts.map(Number)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null
  return { lng, lat }
}

/** Reads a fragment such as "#at=27.8,45.63&layers=a,b". Anything it does not understand is
 * ignored, so a bad link opens the default view instead of failing. */
export function parseViewHash(hash: string): ViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if ([...params.keys()].length === 0) return EMPTY
  const at = parsePlace(params.get('at'))
  const zoneId = params.get('zone')
  const layerId = params.get('layer')
  const layers = params.has('layers')
    ? (params.get('layers') ?? '').split(',').filter((id) => id.length > 0)
    : null
  const pair = (params.get('compare') ?? '').split(',')
  const compare: [string, string] | null =
    pair.length === 2 && pair[0] && pair[1] && pair[0] !== pair[1] ? [pair[0], pair[1]] : null
  const page = params.get('page')
  return {
    at,
    // A zone without its place cannot be shown with the other layers there, so it needs both.
    zone: at && zoneId && layerId ? { id: zoneId, layerId } : null,
    layers,
    ...(compare ? { compare } : {}),
    ...(isPage(page) ? { page } : {}),
  }
}

/** About 1 m at the pilot's latitude: enough to land in the same zone. */
const round = (value: number) => Number(value.toFixed(5))

export function formatViewHash(view: ViewState): string {
  const parts: string[] = []
  if (view.page) parts.push(`page=${view.page}`)
  if (view.at) parts.push(`at=${round(view.at.lng)},${round(view.at.lat)}`)
  if (view.at && view.zone)
    parts.push(`zone=${encodeURIComponent(view.zone.id)}`, `layer=${encodeURIComponent(view.zone.layerId)}`)
  if (view.layers) parts.push(`layers=${view.layers.map(encodeURIComponent).join(',')}`)
  if (view.compare) parts.push(`compare=${view.compare.map(encodeURIComponent).join(',')}`)
  return parts.length > 0 ? `#${parts.join('&')}` : ''
}

const SIGN_IN_KEY = 'landcheck:view-before-sign-in'

/** Google sign-in leaves the app and comes back without the fragment. Keep the view in this
 * tab for that round trip, so a shared link opens its place whatever way a colleague signs in.
 * Only the view is kept, never anything about the account. */
export function rememberViewForSignIn(hash: string = window.location.hash): void {
  try {
    if (hash) sessionStorage.setItem(SIGN_IN_KEY, hash)
  } catch {
    // Storage can be blocked. The link then opens the default view after Google sign-in.
  }
}

/** The view kept before a Google sign-in, once. */
export function takeViewFromSignIn(): string {
  try {
    const hash = sessionStorage.getItem(SIGN_IN_KEY) ?? ''
    sessionStorage.removeItem(SIGN_IN_KEY)
    return hash
  } catch {
    return ''
  }
}

/** The view to open: the address's own fragment, else one kept through a Google sign-in. */
export function initialViewHash(): string {
  const remembered = takeViewFromSignIn()
  return window.location.hash || remembered
}
