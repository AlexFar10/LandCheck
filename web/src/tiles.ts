/**
 * The tile URL template from GET /api/v1/layers (PRD 12.9), made absolute. MapLibre loads tiles
 * in a worker, which needs a full URL. The {z}, {x} and {y} placeholders are kept as they are:
 * new URL() would percent-encode the braces.
 */
export function tileUrl(template: string, origin: string = window.location.origin): string {
  if (/^https?:\/\//.test(template)) return template
  return `${origin}${template.startsWith('/') ? '' : '/'}${template}`
}
