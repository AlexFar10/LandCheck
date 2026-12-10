import type { Place } from './types'

/** The places last checked in this browser, newest first (#145). Only the point is kept, never
 * a searched address's text (#70), and nothing of it reaches the server. */
export const RECENT_STORAGE_KEY = 'landcheck.recent.v1'

/** How many places the menu lists. */
export const RECENT_MAX = 5

/** Two clicks closer than this (about 1 m) are the same place. */
const SAME_PLACE_DEG = 0.00001

function isPlace(value: unknown): value is Place {
  if (typeof value !== 'object' || value === null) return false
  const { lng, lat } = value as Record<string, unknown>
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    Math.abs(lng) <= 180 &&
    Math.abs(lat) <= 90
  )
}

/** The stored list. Anything that is not a list of valid points is dropped, so a damaged or
 * edited record can never put a wrong place in the menu. */
export function parseRecent(raw: string | null): Place[] {
  if (raw === null) return []
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  return value
    .filter(isPlace)
    .map(({ lng, lat }) => ({ lng, lat }))
    .slice(0, RECENT_MAX)
}

function samePlace(a: Place, b: Place): boolean {
  return Math.abs(a.lng - b.lng) < SAME_PLACE_DEG && Math.abs(a.lat - b.lat) < SAME_PLACE_DEG
}

/** The list with `place` first. A place already in it moves to the top instead of repeating. */
export function addRecent(list: Place[], place: Place): Place[] {
  if (!isPlace(place)) return list
  const next = [{ lng: place.lng, lat: place.lat }, ...list.filter((p) => !samePlace(p, place))]
  return next.slice(0, RECENT_MAX)
}

/** The stored list. Storage can be blocked (private modes, site settings): then the list is
 * empty, never an error. */
export function readRecent(): Place[] {
  try {
    return parseRecent(window.localStorage.getItem(RECENT_STORAGE_KEY))
  } catch {
    return []
  }
}

/** Stores the list, or removes the key when it is empty. False when the browser refused. */
export function writeRecent(list: Place[]): boolean {
  try {
    if (list.length === 0) window.localStorage.removeItem(RECENT_STORAGE_KEY)
    else window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
