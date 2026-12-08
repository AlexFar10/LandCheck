import type { Map as MapLibreMap } from 'maplibre-gl'
import { cameraOf } from './camera'

type MoveEvent = { originalEvent?: unknown }

/**
 * Keeps two compared maps on one view. The left map leads: its flights and moves are copied to
 * the right map, which starts on the left map's view. The right map's moves are copied back only
 * when a person makes them (a drag, the wheel, a key). The right map also moves by itself while
 * it loads, and copying that back stopped the left map's flight to a linked place (#136 review).
 * Returns the function that stops the syncing.
 */
export function syncMaps(left: MapLibreMap, right: MapLibreMap): () => void {
  let syncing = false
  const copy = (from: MapLibreMap, to: MapLibreMap) => {
    if (syncing) return
    syncing = true
    try {
      to.jumpTo(cameraOf(from))
    } finally {
      syncing = false
    }
  }
  const leftMoved = () => copy(left, right)
  const rightMoved = (event: MoveEvent) => {
    if (event?.originalEvent) copy(right, left)
  }
  copy(left, right)
  left.on('move', leftMoved)
  right.on('move', rightMoved)
  return () => {
    left.off('move', leftMoved)
    right.off('move', rightMoved)
  }
}
