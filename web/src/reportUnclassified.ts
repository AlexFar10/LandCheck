import type { Map as MapLibreMap } from 'maplibre-gl'
import { isUnclassified } from './legendStyle'
import type { Layer } from './types'

/** Map source IDs of the layers' zones are this prefix and the layer ID. */
export const ZONES_PREFIX = 'zones-'

/**
 * Reports each visible layer whose loaded tiles started or stopped holding a zone the layer draws
 * grey, so the legend names that grey only while the map can show it. The browser has no full zone
 * list any more, only tiles. `reported` keeps the last state sent.
 */
export function reportUnclassified(
  instance: MapLibreMap,
  layers: Layer[],
  visible: Record<string, boolean>,
  reported: Record<string, boolean>,
  onChange: (layerId: string, present: boolean) => void,
) {
  for (const layer of layers) {
    const sourceId = `${ZONES_PREFIX}${layer.id}`
    if (!visible[layer.id] || !instance.getSource(sourceId)) continue
    const present = instance
      .querySourceFeatures(sourceId, { sourceLayer: layer.tiles.source_layer })
      .some((feature) => isUnclassified(layer, feature.properties?.classification))
    if (Boolean(reported[layer.id]) === present) continue
    reported[layer.id] = present
    onChange(layer.id, present)
  }
}
