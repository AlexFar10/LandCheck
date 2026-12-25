import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl'
import type { LegendEntry, Layer } from './types'

/** For zones whose class is not in the layer's legend. Grey, never green (PRD 10.4). */
export const UNCLASSIFIED_COLOR = '#6b7280'
export const NOT_CLASSIFIED = 'Not classified'
/** A layer whose data gives no legend still has its zones drawn. */
export const MAPPED_AREA = 'Mapped area'

/** How strongly zones are filled. Places where the source looked and found nothing are drawn
 * faintly and without an outline, so they do not look like a result (LAYER_FORMAT.md, "Legend"). */
export const FILL_OPACITY = 0.35
export const NOT_OBSERVED_OPACITY = 0.15
/** Grid cells have no outline, which at the start zoom would cover each 200 m cell in lines,
 * so their fill is a little stronger instead (docs/LAYER_FORMAT.md Section 6). */
export const GRID_FILL_OPACITY = 0.45

/** Same width as the zone outlines on the map. */
export const OUTLINE_WIDTH = 2
/** The dash-dot line around the area a layer covers. Its pattern differs from every layer
 * outline below, so it is not told apart by colour alone (PRD 10.4). */
export const COVERAGE_COLOR = '#334155'
export const COVERAGE_DASH = [4, 2, 1, 2]

/** The selected zone's outline and the marker of a clicked place. */
export const SELECTED_COLOR = '#111827'

/** Outline styles, so layers with the same colour still look different (PRD 10.4).
 * Dash lengths are in line widths, as MapLibre's line-dasharray expects. */
const OUTLINE_DASHES: (number[] | null)[] = [null, [3, 2], [1, 1]]

/** Whether a layer is the Copernicus EMS reference map, as opposed to Land Check's own analysis. */
export function isCemsReference(layer: Layer): boolean {
  return layer.method_version.startsWith('cems-ingest')
}

/** Whether a layer's zones are cells of the analysis grid. Their cells are drawn as a fill
 * without outlines. Layers that keep the source polygons, such as CEMS, keep their outlines. */
export function isGridLayer(layer: Layer): boolean {
  return layer.grid_id != null
}

/** One outline style per outlined layer. Default layers come first and get the solid line.
 * Grid layers have no outline, so they take no style. */
export function outlineDashes(layers: Layer[]): Record<string, number[] | null> {
  const outlined = layers.filter((layer) => !isGridLayer(layer))
  const ordered = [
    ...outlined.filter((layer) => layer.default_visible),
    ...outlined.filter((layer) => !layer.default_visible),
  ]
  return {
    ...Object.fromEntries(layers.filter(isGridLayer).map((layer) => [layer.id, null])),
    ...Object.fromEntries(
      ordered.map((layer, i) => [layer.id, OUTLINE_DASHES[i % OUTLINE_DASHES.length]]),
    ),
  }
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

/** Whether the map draws the layer from its full-resolution raster instead of its cells. */
export function drawsRaster(layer: Layer): boolean {
  return isGridLayer(layer) && layer.raster != null
}

/** Opacity of a layer's raster tiles. The tiles draw not_observed classes at a third of it, so
 * they match the cells (landcheck/api/raster_render.py, NOT_OBSERVED_ALPHA_SHARE). */
export const RASTER_OPACITY = GRID_FILL_OPACITY

/** The legend's note for a layer drawn from its raster: the map shows its source pixels, and a
 * click still selects the cell the evidence quotes. */
export function rasterNote(layer: Layer): string | null {
  if (!drawsRaster(layer) || !layer.raster) return null
  return `Drawn from the ${layer.raster.resolution_m} m source pixels. A click selects the grid cell.`
}

/** Fill opacity of a layer's zones: faint where the source looked and found nothing, and a
 * little stronger for grid cells, which have no outline. A layer drawn from its raster keeps its
 * cells invisible, so a click still selects the cell and the evidence quotes it. */
export function zoneOpacity(layer: Layer): number | ExpressionSpecification {
  if (drawsRaster(layer)) return 0
  return [
    'case',
    ['==', ['get', 'coverage_status'], 'not_observed'],
    NOT_OBSERVED_OPACITY,
    isGridLayer(layer) ? GRID_FILL_OPACITY : FILL_OPACITY,
  ]
}

/** Modelled hazard zones (the ANAR flood-hazard zone) are drawn as a diagonal hatch in flood blue
 * with an outline, so they read as flood but differ from the solid fills of observed floods. Never
 * purple (sample data) and never green (DESIGN.md, PRD 10.4). */
export function isHatched(layer: { hazard_type: string }): boolean {
  return layer.hazard_type === 'flood_hazard_zone'
}

export const HATCH_IMAGE = 'hatch-flood-zone'
export const HATCH_COLOR = [0x1d, 0x4e, 0xd8] as const
export const HATCH_SIZE = 8
/** How strongly the hatch lines are drawn. */
export const HATCH_OPACITY = 0.85

/** The hatch tile: transparent, with two pixels of every eight on the diagonal in flood blue, so
 * it repeats without seams. RGBA, as MapLibre's addImage expects. */
export function hatchPixels(): Uint8Array {
  const data = new Uint8Array(HATCH_SIZE * HATCH_SIZE * 4)
  for (let y = 0; y < HATCH_SIZE; y++) {
    for (let x = 0; x < HATCH_SIZE; x++) {
      if ((x + y) % HATCH_SIZE > 1) continue
      const i = (y * HATCH_SIZE + x) * 4
      data.set([...HATCH_COLOR, 255], i)
    }
  }
  return data
}

/** Gives a map the hatch image the first time a tile needs it. Works before the style has loaded,
 * which a direct addImage does not. MapLibre waits for a resolver before it draws the tile. The
 * `styleimagemissing` event comes too late: the tiles that asked first then stay without their
 * hatch, and a flood zone would show with no fill there. */
export function registerHatch(
  map: Pick<MapLibreMap, 'setMissingStyleImageResolver' | 'hasImage' | 'addImage'>,
): void {
  map.setMissingStyleImageResolver((id) => {
    if (id !== HATCH_IMAGE || map.hasImage(HATCH_IMAGE)) return
    map.addImage(HATCH_IMAGE, { width: HATCH_SIZE, height: HATCH_SIZE, data: hatchPixels() })
  })
}

/** Paint of a layer's fill: the hatch for a modelled hazard zone, otherwise its colour and
 * opacity. Grid layers get no antialiasing, so neighbouring cells leave no seams. */
export function zoneFillPaint(layer: Layer) {
  if (isHatched(layer)) {
    return { 'fill-pattern': HATCH_IMAGE, 'fill-opacity': HATCH_OPACITY, 'fill-antialias': false }
  }
  return {
    'fill-color': zoneColor(layer),
    'fill-opacity': zoneOpacity(layer),
    'fill-antialias': false,
  }
}

/** Outline opacity on the map: none where the source looked and found nothing. */
export const zoneLineOpacity: ExpressionSpecification = [
  'case',
  ['==', ['get', 'coverage_status'], 'not_observed'],
  0,
  1,
]

/** Whether zoneColor draws a zone with these properties grey. A layer drawn in one colour never
 * does. Otherwise: a class the legend does not name or, with coverage_status entries, a zone with
 * no class whose status the legend does not name either. Tiles leave a null class out, so it
 * arrives as undefined. */
export function isUnclassified(
  layer: Layer,
  properties: { classification?: unknown; coverage_status?: unknown },
): boolean {
  const entries = classes(layer)
  const { classification, coverage_status } = properties
  const byStatus = entries.filter((entry) => entry.coverage_status)
  if (byStatus.length > 0) {
    if (classification === null || classification === undefined) {
      return !byStatus.some((entry) => entry.coverage_status === coverage_status)
    }
    return !entries.some((entry) => !entry.coverage_status && entry.label === classification)
  }
  if (entries.length < 2) return false
  return typeof classification !== 'string' || !entries.some((entry) => entry.label === classification)
}

/** What the legend shows for a layer. Matches zoneColor, so every colour on the map is named.
 * `unclassified` says whether the map has drawn a zone of this layer grey (isUnclassified). */
export function legendItems(layer: Layer, unclassified = false): LegendEntry[] {
  const entries = classes(layer)
  const withGrey = [...entries, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }]
  // A layer coloured by coverage_status can draw a zone grey even with one entry per status.
  if (entries.some((entry) => entry.coverage_status)) return unclassified ? withGrey : entries
  if (entries.length === 0) return [{ label: MAPPED_AREA, color: UNCLASSIFIED_COLOR }]
  if (entries.length === 1) return entries
  return unclassified ? withGrey : entries
}

/** How a layer's source is labelled: sample data, an official reference map (Copernicus EMS or
 * ANAR), or Land Check's own analysis. Sample data is never labelled as a result of any kind, and
 * official ANAR data is never labelled as our own work. */
export type SourceKind = 'sample' | 'cems' | 'anar' | 'analysis'

export function sourceKind(item: { method_version: string; sample: boolean }): SourceKind {
  if (item.sample) return 'sample'
  if (item.method_version.startsWith('cems-ingest')) return 'cems'
  if (item.method_version.startsWith('anar-ingest')) return 'anar'
  return 'analysis'
}
