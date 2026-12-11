import { sourceKind } from './legendStyle'
import type { Layer } from './types'

/** Two layers shown side by side: `left` under the divider's left side, `right` on the other. */
export interface ComparePair {
  left: string
  right: string
}

const days = (date: string) => Date.parse(date) / 86_400_000

/** The layer to put next to `left`: one of the same hazard, from another source if there is
 * one (a CEMS map next to our own analysis), then the nearest date. Null when none fits. */
export function partnerFor(left: Layer, layers: Layer[]): Layer | null {
  const candidates = layers.filter(
    (layer) => layer.id !== left.id && layer.hazard_type === left.hazard_type,
  )
  if (candidates.length === 0) return null
  const otherSource = (layer: Layer) => (sourceKind(layer) !== sourceKind(left) ? 0 : 1)
  const gap = (layer: Layer) => {
    const d = Math.abs(days(layer.observation_date) - days(left.observation_date))
    return Number.isFinite(d) ? d : Number.MAX_VALUE
  }
  return [...candidates].sort((a, b) => otherSource(a) - otherSource(b) || gap(a) - gap(b))[0]
}

/** The pair a new comparison opens with: the first layer on the map that has a partner, else
 * the first layer that has one. Null when no two layers share a hazard. */
export function defaultPair(layers: Layer[], visible: Record<string, boolean>): ComparePair | null {
  const ordered = [...layers.filter((layer) => visible[layer.id]), ...layers.filter((layer) => !visible[layer.id])]
  for (const left of ordered) {
    const right = partnerFor(left, layers)
    if (right) return { left: left.id, right: right.id }
  }
  return null
}

/** A pair from a link, if both layers exist and differ. */
export function validPair(pair: [string, string] | undefined, layers: Layer[]): ComparePair | null {
  if (!pair) return null
  const [left, right] = pair
  const ids = new Set(layers.map((layer) => layer.id))
  return left !== right && ids.has(left) && ids.has(right) ? { left, right } : null
}

/** Moves the divider. `position` is the share of the width left of it, in percent. */
export function clampDivider(position: number): number {
  return Math.min(95, Math.max(5, Math.round(position)))
}
