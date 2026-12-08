import type { Layer } from './types'

/** Layers that are one product in different years, such as "Summer vegetation (NDVI), 2018" to
 * "…, 2025". The layer panel shows them as one card with a year picker, so the list stays short.
 * The API contract is unchanged: each year is still its own layer with its own visibility. */
export interface LayerSeries {
  kind: 'series'
  /** The shared title, without the year. */
  title: string
  /** Oldest year first. */
  layers: Layer[]
  years: string[]
}

export type LayerItem = { kind: 'layer'; layer: Layer } | LayerSeries

const YEAR_SUFFIX = /^(.*\S),\s*(\d{4})$/

function seriesKey(layer: Layer): { key: string; title: string; year: string } | null {
  const match = YEAR_SUFFIX.exec(layer.title)
  if (!match) return null
  return { key: `${layer.hazard_type}|${match[1]}`, title: match[1], year: match[2] }
}

/** Groups a module's layers into single layers and year series, in the order the API sent them.
 * A title with a year that no other layer shares stays a single layer. */
export function groupSeries(layers: Layer[]): LayerItem[] {
  const byKey = new Map<string, { title: string; members: { layer: Layer; year: string }[] }>()
  for (const layer of layers) {
    const k = seriesKey(layer)
    if (!k) continue
    const entry = byKey.get(k.key) ?? { title: k.title, members: [] }
    entry.members.push({ layer, year: k.year })
    byKey.set(k.key, entry)
  }
  const items: LayerItem[] = []
  const placed = new Set<string>()
  for (const layer of layers) {
    const k = seriesKey(layer)
    const entry = k ? byKey.get(k.key) : undefined
    if (!k || !entry || entry.members.length < 2) {
      items.push({ kind: 'layer', layer })
      continue
    }
    if (placed.has(k.key)) continue
    placed.add(k.key)
    const members = [...entry.members].sort((a, b) => a.year.localeCompare(b.year))
    items.push({
      kind: 'series',
      title: entry.title,
      layers: members.map((m) => m.layer),
      years: members.map((m) => m.year),
    })
  }
  return items
}

/** The year a series shows: the one switched on, else the latest. */
export function shownIndex(series: LayerSeries, visible: Record<string, boolean>): number {
  const on = series.layers.findIndex((layer) => visible[layer.id])
  return on >= 0 ? on : series.layers.length - 1
}
