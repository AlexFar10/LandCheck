import type { Place } from './types'

/**
 * A place pasted into the search box instead of an address: a Google Maps link or coordinates.
 * It is read here, in the browser. The text is never sent to the server or the geocoder (#70).
 *
 * - `place`: the point the link or the coordinates name.
 * - `short_link`: a maps.app.goo.gl or goo.gl/maps link. Only a request to Google can say where it
 *   points, and the API must not fetch a user's URL (AGENTS.md), so the user is asked for the
 *   full link instead.
 * - `no_place`: any other link, or a Google Maps link without a point. A link is never sent to
 *   the geocoder as if it were an address.
 * - null: not a link or coordinates, so it goes to the address search as before.
 */
export type SharedPlace =
  | { kind: 'place'; place: Place }
  | { kind: 'short_link' }
  | { kind: 'no_place' }
  | null

const NUMBER = String.raw`[-+]?\d{1,3}(?:\.\d+)?`

function valid(lat: number, lng: number): Place | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lng, lat }
}

/** "45.61, 27.80" (Google's order: latitude first), or "45.61° N, 27.80° E" as the app writes it. */
function parseCoordinates(text: string): Place | null {
  const plain = new RegExp(String.raw`^(${NUMBER})\s*,\s*(${NUMBER})$`).exec(text)
  if (plain) return valid(Number(plain[1]), Number(plain[2]))
  const hemi = new RegExp(
    String.raw`^(\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])\s*,?\s*(\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])$`,
    'i',
  ).exec(text)
  if (hemi) {
    const lat = Number(hemi[1]) * (hemi[2].toUpperCase() === 'S' ? -1 : 1)
    const lng = Number(hemi[3]) * (hemi[4].toUpperCase() === 'W' ? -1 : 1)
    return valid(lat, lng)
  }
  return null
}

function isGoogleMaps(url: URL): boolean {
  const host = url.hostname.toLowerCase()
  // google.com, google.ro, google.co.uk and so on, with or without www or maps.
  const google = /^(?:www\.|maps\.)?google\.[a-z.]{2,6}$/.test(host)
  return google && (host.startsWith('maps.') || url.pathname.startsWith('/maps'))
}

function isShortLink(url: URL): boolean {
  const host = url.hostname.toLowerCase()
  return host === 'maps.app.goo.gl' || (host === 'goo.gl' && url.pathname.startsWith('/maps'))
}

/** The point a full Google Maps link names. The pin (!3d…!4d…) comes first, then a searched
 * or shared point (q, query, ll, …), then the centre of the view (@lat,lng). */
function parseGoogleMaps(url: URL): Place | null {
  let text = url.pathname + url.search + url.hash
  try {
    text = decodeURIComponent(text)
  } catch {
    // A malformed escape: read the link as it is.
  }
  const pin = new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`).exec(text)
  if (pin) return valid(Number(pin[1]), Number(pin[2]))
  for (const key of ['q', 'query', 'll', 'destination', 'center', 'daddr']) {
    const value = url.searchParams.get(key)
    const place = value ? parseCoordinates(value.replace(/^loc:/, '').trim()) : null
    if (place) return place
  }
  const view = new RegExp(String.raw`/@(${NUMBER}),(${NUMBER})(?:,|$|/)`).exec(url.pathname)
  if (view) return valid(Number(view[1]), Number(view[2]))
  // A link to a place by name only, like /maps/place/Pechea, needs the geocoder.
  return null
}

export function parseSharedPlace(input: string): SharedPlace {
  const text = input.trim()
  const coordinates = parseCoordinates(text)
  if (coordinates) return { kind: 'place', place: coordinates }
  // A link copied without its https://, as some apps share it.
  const link = /^https?:\/\//i.test(text)
    ? text
    : /^(?:www\.)?(?:maps\.google\.|google\.[a-z.]{2,6}\/maps|maps\.app\.goo\.gl\/|goo\.gl\/maps)/i.test(text)
      ? `https://${text}`
      : null
  if (!link) return null
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return { kind: 'no_place' }
  }
  if (isShortLink(url)) return { kind: 'short_link' }
  const place = isGoogleMaps(url) ? parseGoogleMaps(url) : null
  return place ? { kind: 'place', place } : { kind: 'no_place' }
}
