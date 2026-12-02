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
