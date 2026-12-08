/** Ease in and out: a slow start, speed in the middle and a soft landing, like a camera on a
 * dolly. Used for the map's flights to a searched address or a shared place. */
export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

/** How the map flies to a place: a slow start, speed in the middle and a soft landing. Reduced
 * motion makes MapLibre jump there instead (`essential` stays false). The length comes from
 * `flightDuration`, never from MapLibre's `speed` and `maxDuration`: past `maxDuration` MapLibre
 * does not shorten a flight, it jumps (#134 review). */
export const FLIGHT = {
  curve: 1.6,
  easing: easeInOutCubic,
} as const

/** The shortest and longest flight, in milliseconds. The easing keeps its slow start and soft
 * landing inside whatever length the flight gets, so the whole animation fits in 4 s. */
export const FLIGHT_MS = { min: 1000, max: 4000 } as const

export interface View {
  lng: number
  lat: number
  zoom: number
}

const EARTH_RADIUS_KM = 6371

function distanceKm(a: View, b: View): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The length of a flight: longer for a farther place or a bigger zoom change, always between
 * `FLIGHT_MS.min` and `FLIGHT_MS.max`, so a long flight is slower but never a jump. */
export function flightDuration(from: View, to: View): number {
  const ms = 1000 + 650 * Math.log2(1 + distanceKm(from, to)) + 120 * Math.abs(to.zoom - from.zoom)
  return Math.round(Math.min(FLIGHT_MS.max, Math.max(FLIGHT_MS.min, ms)))
}
