/** A box on screen, as `getBoundingClientRect` gives it. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** How far to pan the map so that it keeps still on screen when its box changes (#153).
 * MapLibre keeps the centre of a resized map, so the evidence panel opening on its left would push
 * everything right by half the panel's width. Only a move of the left edge counts: a window
 * resize and the phone's sheet keep the centre as before. Null: nothing to do. */
export function steadyPan(before: Box, after: Box): [number, number] | null {
  const dLeft = after.left - before.left
  if (Math.abs(dLeft) < 1) return null
  return [
    dLeft + (after.width - before.width) / 2,
    after.top - before.top + (after.height - before.height) / 2,
  ]
}

/** The clicked place is under the panel that just opened, or too close to its edge to see. */
export const HIDDEN_LEFT_PX = 24
