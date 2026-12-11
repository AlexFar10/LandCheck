/** Null means the source has no value. Show that, never 0 or an empty string. */
export function displayValue(value: string | number | null | undefined): string {
  return value === null || value === undefined ? 'Not available' : String(value)
}

/** MapLibre inserts attribution as HTML, so text from the API is escaped first. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** A clicked place as degrees with hemispheres, e.g. 45.5050° N, 27.6550° E. */
export function formatPlace({ lng, lat }: { lng: number; lat: number }): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`
}
