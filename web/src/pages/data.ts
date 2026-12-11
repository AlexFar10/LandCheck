import { MENU_COPY } from '../copy'
import { groupSeries, type LayerSeries } from '../series'
import type { Layer, LayerSummary, SummaryResponse } from '../types'
import type { Page } from '../viewLink'

/** Each page's title, as the menu names it. */
export const PAGE_TITLE: Record<Page | 'map', string> = {
  map: MENU_COPY.map,
  overview: MENU_COPY.overview,
  flood: MENU_COPY.flood,
  ground: MENU_COPY.ground,
  vegetation: MENU_COPY.vegetation,
  sources: MENU_COPY.sources,
}

/** A layer's figures from GET /api/v1/summary next to its metadata from GET /api/v1/layers.
 * The pages print only these: nothing is typed in (PRD 12.14, #146). */
export interface Figures {
  layer: Layer
  summary: LayerSummary
}

/** Each served layer with its figures, in the order of the layer list. A layer the summary does
 * not cover is left out rather than shown with made-up figures. */
export function joinFigures(layers: Layer[], summary: SummaryResponse): Figures[] {
  const byId = new Map(summary.layers.map((s) => [s.layer_id, s]))
  return layers.flatMap((layer) => {
    const found = byId.get(layer.id)
    return found ? [{ layer, summary: found }] : []
  })
}

export const ofHazard = (figures: Figures[], hazard: string) =>
  figures.filter((f) => f.layer.hazard_type === hazard)

/** Oldest first, so a list reads like a timeline. */
export const byDate = (figures: Figures[]) =>
  [...figures].sort((a, b) => a.layer.observation_date.localeCompare(b.layer.observation_date))

/** The year series among the land use layers (the summer vegetation layers, series.ts). */
export function vegetationSeries(layers: Layer[]): LayerSeries | null {
  const land = layers.filter((layer) => layer.hazard_type === 'land_use')
  const series = groupSeries(land).find((item): item is LayerSeries => item.kind === 'series')
  return series ?? null
}

const en = (value: number, digits: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** "1,078.6 ha". */
export const formatHa = (ha: number) => `${en(ha, 1)} ha`

/** "2,289". */
export const formatCount = (n: number) => n.toLocaleString('en-US')

/** A measured value with its unit, to at most 2 decimals as the API gives it: "-0.85 mm/year". */
export const formatMeasure = (value: number, unit: string) =>
  `${value.toLocaleString('en-US', { maximumFractionDigits: 3 })} ${unit}`

/** A grid layer counts cells; a source layer counts mapped areas. */
export const zoneNoun = (layer: Layer, n: number) =>
  layer.grid_id ? (n === 1 ? 'cell' : 'cells') : n === 1 ? 'mapped area' : 'mapped areas'

/** "EPSG:32635" as words for a note under the areas. */
export const areaNote = (crs: string) =>
  `Areas in hectares, measured in ${crs} (the UTM zone of each layer's coverage), counted from the served dataset.`

/** A layer drawn as grid cells. Its zones are whole cells, so adding up their areas would give the
 * area of the cells that hold a value, not of what was mapped inside them: the pages count its
 * cells and never print a hectare total for it (PRD 12.14). */
export const isGrid = (layer: Layer) => Boolean(layer.grid_id)

/** "598 of 15,119 cells". */
export const cellsOf = (observed: number, all: number) => `${formatCount(observed)} of ${formatCount(all)} cells`

/** The EGMS layer's cells hold Land Check's median of the EGMS Ortho 100 m points in each 200 m cell (method
 * `ground-egms-cells-*`, the layer's meaning and provenance). Only that method gets the sentence
 * that says so: another ground layer would be described wrongly (#160). */
export const isEgmsCellMedian = (layer: Layer) => layer.method_version.startsWith('ground-egms-cells-')
