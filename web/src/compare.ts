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

/** The gap between a picker's list and its tag and legend (`gap-1`). */
export const DETAILS_GAP = 4
/** Below 900 px: the grip's size, the gap it keeps under the cards and above the folded credits,
 * and the height kept free at the bottom of the map for the folded credits (#144, #158). */
const GRIP = 32
const GRIP_GAP = 8
const CREDITS_ROOM = 48
/** The fewest pixels an open legend keeps on a short map, so it still shows a row or two. */
const DETAILS_MIN = 56

/**
 * Below 900 px, where the grip may sit and how tall the open legend may be (#158). The grip's centre
 * is at least 24 px under the cards' end (`min`), and never lower than just above the folded credits
 * (`max`), so it stays on the map. The open legend scrolls past the room left between the folded
 * cards and the grip, so the cards end above the grip.
 */
export function gripRoom({ end, folded, height }: { end: number; folded: number; height: number }) {
  const max = height - CREDITS_ROOM - GRIP_GAP - GRIP / 2
  const cardsEnd = max - GRIP / 2 - GRIP_GAP
  return {
    min: end + GRIP_GAP + GRIP / 2,
    max,
    detailsMax: Math.max(DETAILS_MIN, cardsEnd - folded - DETAILS_GAP),
  }
}
