import type { ExpressionSpecification } from 'maplibre-gl'
import type { LegendEntry, Layer } from './types'

/** For zones whose class is not in the layer's legend. Grey, never green (PRD 10.4). */
export const UNCLASSIFIED_COLOR = '#6b7280'
export const NOT_CLASSIFIED = 'Not classified'
/** A layer whose data gives no legend still has its zones drawn. */
export const MAPPED_AREA = 'Mapped area'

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
 * legend entry named by its classification, and grey when there is none. */
export function zoneColor(layer: Layer): string | ExpressionSpecification {
  const entries = classes(layer)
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

/** Whether zoneColor draws a zone with this classification grey. Only a layer with several
 * classes does that: for a missing class, or one its legend does not name. Tiles leave a null
 * class out, so it arrives as undefined. */
export function isUnclassified(layer: Layer, classification: unknown): boolean {
  const entries = classes(layer)
  if (entries.length < 2) return false
  return typeof classification !== 'string' || !entries.some((entry) => entry.label === classification)
}

/** What the legend shows for a layer. Matches zoneColor, so every colour on the map is named.
 * `unclassified` says whether the map has drawn a zone of this layer grey (isUnclassified). */
export function legendItems(layer: Layer, unclassified = false): LegendEntry[] {
  const entries = classes(layer)
  if (entries.length === 0) return [{ label: MAPPED_AREA, color: UNCLASSIFIED_COLOR }]
  if (entries.length === 1) return entries
  return unclassified ? [...entries, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }] : entries
}

/** How a layer's source is labelled: sample data, the Copernicus EMS reference map, or Land Check's
 * own analysis. Sample data is never labelled as a result of either kind. */
export type SourceKind = 'sample' | 'cems' | 'analysis'

export function sourceKind(item: { method_version: string; sample: boolean }): SourceKind {
  if (item.sample) return 'sample'
  return item.method_version.startsWith('cems-ingest') ? 'cems' : 'analysis'
}
