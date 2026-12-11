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

/** Degrees, minutes and seconds as Google shows a pin: 45°37'46.9"N, or 45°36'N. */
const DMS = String.raw`(\d{1,3})\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|'')\s*)?)?([NSEW])`

function fromDms(degrees: string, minutes: string | undefined, seconds: string | undefined, hemisphere: string): number {
  const value = Number(degrees) + Number(minutes ?? 0) / 60 + Number(seconds ?? 0) / 3600
  return /[SW]/i.test(hemisphere) ? -value : value
}

/**
 * Coordinates, latitude first as Google gives them:
 * - "45.61, 27.80", or "45.61 27.80" with a space (both numbers need decimals then);
 * - "45,61 27,80", with decimal commas;
 * - "45.61° N, 27.80° E" as the app writes it;
 * - "45°37'46.9"N 27°48'07.9"E" or "45°36'N 27°48'E" as Google shows a pin.
 */
function parseCoordinates(text: string): Place | null {
  const plain = new RegExp(String.raw`^(${NUMBER})\s*,\s*(${NUMBER})$`).exec(text)
  if (plain) return valid(Number(plain[1]), Number(plain[2]))
  const spaced = /^([-+]?\d{1,2}\.\d+)\s+([-+]?\d{1,3}\.\d+)$/.exec(text)
  if (spaced) return valid(Number(spaced[1]), Number(spaced[2]))
  const commas = /^([-+]?\d{1,2}),(\d+)\s+([-+]?\d{1,3}),(\d+)$/.exec(text)
  if (commas) return valid(Number(`${commas[1]}.${commas[2]}`), Number(`${commas[3]}.${commas[4]}`))
  const dms = new RegExp(String.raw`^${DMS}\s*,?\s*${DMS}$`, 'i').exec(text)
  if (dms && /[NS]/i.test(dms[4]) && /[EW]/i.test(dms[8])) {
    return valid(fromDms(dms[1], dms[2], dms[3], dms[4]), fromDms(dms[5], dms[6], dms[7], dms[8]))
  }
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
  // google.com, google.ro, google.co.uk, google.com.br and so on, with or without www or maps.
  // Not google.ab.cd: after "google." comes com, a country code, or co. or com. and a country code.
  const google = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)
  return google && (host.startsWith('maps.') || url.pathname.startsWith('/maps'))
}

function isShortLink(url: URL): boolean {
  const host = url.hostname.toLowerCase()
  return host === 'maps.app.goo.gl' || (host === 'goo.gl' && url.pathname.startsWith('/maps'))
}

/** The point a full Google Maps link names. The pin (!3d…!4d…) comes first, then a searched
 * or shared point (q, query, ll, …), then the centre of the view (@lat,lng).
 * A place opened after a search carries two pins: the earlier search first, the place last.
 * So the last pin is the place (#139 review). */
function parseGoogleMaps(url: URL): Place | null {
  let text = url.pathname + url.search + url.hash
  try {
    text = decodeURIComponent(text)
  } catch {
    // A malformed escape: read the link as it is.
  }
  const pins = [...text.matchAll(new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`, 'g'))]
  const pin = pins.at(-1)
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
