import type { ExpressionSpecification } from 'maplibre-gl'
import type { LegendEntry, Layer, Zone } from './types'

/** For zones whose class is not in the layer's legend. Grey, never green (PRD 10.4). */
export const UNCLASSIFIED_COLOR = '#6b7280'
export const NOT_CLASSIFIED = 'Not classified'
/** A layer whose data gives no legend still has its zones drawn. */
export const MAPPED_AREA = 'Mapped area'

/** How strongly zones are filled. Places where the source looked and found nothing are drawn
 * faintly and without an outline, so they do not look like a result (LAYER_FORMAT.md, "Legend"). */
export const FILL_OPACITY = 0.35
export const NOT_OBSERVED_OPACITY = 0.15

/** Same width as the zone outlines on the map. */
export const OUTLINE_WIDTH = 2
/** The dash-dot line around the area a layer covers. Its pattern differs from every layer
 * outline below, so it is not told apart by colour alone (PRD 10.4). */
export const COVERAGE_COLOR = '#334155'
export const COVERAGE_DASH = [4, 2, 1, 2]

/** Outline styles, so layers with the same colour still look different (PRD 10.4).
 * Dash lengths are in line widths, as MapLibre's line-dasharray expects. */
const OUTLINE_DASHES: (number[] | null)[] = [null, [3, 2], [1, 1]]

/** Whether a layer is the Copernicus EMS reference map, as opposed to Land Check's own analysis. */
export function isCemsReference(layer: Layer): boolean {
  return layer.method_version.startsWith('cems-ingest')
}

/** One outline style per layer. Default layers come first and get the solid line. */
export function outlineDashes(layers: Layer[]): Record<string, number[] | null> {
  const ordered = [
    ...layers.filter((layer) => layer.default_visible),
    ...layers.filter((layer) => !layer.default_visible),
  ]
  return Object.fromEntries(
    ordered.map((layer, i) => [layer.id, OUTLINE_DASHES[i % OUTLINE_DASHES.length]]),
  )
}

/** The legend as the data gives it, with each label once. */
function classes(layer: Layer): LegendEntry[] {
  const seen = new Set<string>()
  return layer.legend.filter((entry) => !seen.has(entry.label) && seen.add(entry.label))
}

/** Colour of a layer's zones on the map. With several classes, a zone takes the colour of the
 * legend entry named by its classification, and grey when there is none. A legend with
 * coverage_status entries colours the zones without a classification by their status. */
export function zoneColor(layer: Layer): string | ExpressionSpecification {
  const entries = classes(layer)
  const byStatus = entries.filter((entry) => entry.coverage_status)
  if (byStatus.length > 0) return colorByClassOrStatus(entries, byStatus)
  if (entries.length === 0) return UNCLASSIFIED_COLOR
  // One entry describes every zone, whatever its classification says.
  if (entries.length === 1) return entries[0].color
  // The spread hides the label and colour pairs from TypeScript, hence the cast.
  return [
    'match',
    ['get', 'classification'],
    ...entries.flatMap((entry) => [entry.label, entry.color]),
    UNCLASSIFIED_COLOR,
  ] as unknown as ExpressionSpecification
}

function colorByClassOrStatus(entries: LegendEntry[], byStatus: LegendEntry[]): ExpressionSpecification {
  const statusColor = [
    'match',
    ['get', 'coverage_status'],
    ...byStatus.flatMap((entry) => [entry.coverage_status, entry.color]),
    UNCLASSIFIED_COLOR,
  ]
  const byClass = entries.filter((entry) => !entry.coverage_status)
  if (byClass.length === 0) return statusColor as unknown as ExpressionSpecification
  const classColor = [
    'match',
    ['get', 'classification'],
    ...byClass.flatMap((entry) => [entry.label, entry.color]),
    UNCLASSIFIED_COLOR,
  ]
  return [
    'case',
    ['==', ['get', 'classification'], null],
    statusColor,
    classColor,
  ] as unknown as ExpressionSpecification
}

/** Fill opacity on the map: faint where the source looked and found nothing. */
export const zoneOpacity: ExpressionSpecification = [
  'case',
  ['==', ['get', 'coverage_status'], 'not_observed'],
  NOT_OBSERVED_OPACITY,
  FILL_OPACITY,
]

/** Outline opacity on the map: none where the source looked and found nothing. */
export const zoneLineOpacity: ExpressionSpecification = [
  'case',
  ['==', ['get', 'coverage_status'], 'not_observed'],
  0,
  1,
]

/** What the legend shows for a layer. Matches zoneColor, so every colour on the map is named. */
export function legendItems(layer: Layer, zones: Zone[] = []): LegendEntry[] {
  const entries = classes(layer)
  const byStatus = entries.filter((entry) => entry.coverage_status)
  if (byStatus.length > 0) {
    const labels = new Set(entries.filter((entry) => !entry.coverage_status).map((entry) => entry.label))
    const statuses = new Set<string | undefined>(byStatus.map((entry) => entry.coverage_status))
    const unmatched = zones.some(({ properties: { classification, coverage_status } }) =>
      classification === null ? !statuses.has(coverage_status) : !labels.has(classification),
    )
    return unmatched ? [...entries, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }] : entries
  }
  if (entries.length === 0) return [{ label: MAPPED_AREA, color: UNCLASSIFIED_COLOR }]
  if (entries.length === 1) return entries
  const labels = new Set(entries.map((entry) => entry.label))
  const unclassified = zones.some(({ properties: { classification } }) =>
    classification === null || !labels.has(classification),
  )
  return unclassified ? [...entries, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }] : entries
}

/** How a layer's source is labelled: sample data, the Copernicus EMS reference map, or Land Check's
 * own analysis. Sample data is never labelled as a result of either kind. */
export type SourceKind = 'sample' | 'cems' | 'analysis'

export function sourceKind(item: { method_version: string; sample: boolean }): SourceKind {
  if (item.sample) return 'sample'
  return item.method_version.startsWith('cems-ingest') ? 'cems' : 'analysis'
}
