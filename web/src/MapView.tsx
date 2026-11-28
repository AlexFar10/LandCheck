import { useEffect, useRef } from 'react'
import { Map as MapLibreMap, NavigationControl, ScaleControl } from 'maplibre-gl'
import type { GeoJSONSource } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import './maplibre-worker'
import { BASEMAP_STYLE, PILOT_CENTER, PILOT_ZOOM } from './basemap'
import type { Layer, Zone } from './types'

const COVERAGE_COLOR = '#334155'

interface Props {
  layers: Layer[]
  zones: Record<string, Zone[]>
  visible: Record<string, boolean>
}

/** MapLibre map centred on the pilot. Draws each layer's coverage boundary and its zones. */
export function MapView({ layers, zones, visible }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)

  useEffect(() => {
    if (!container.current) return
    const instance = new MapLibreMap({
      container: container.current,
      style: BASEMAP_STYLE,
      center: PILOT_CENTER,
      zoom: PILOT_ZOOM,
      // Expanded, so the basemap attribution stays visible.
      attributionControl: { compact: false },
    })
    instance.addControl(new NavigationControl(), 'top-left')
    instance.addControl(new ScaleControl(), 'bottom-left')
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const draw = () => {
      for (const layer of layers) {
        const coverageId = `coverage-${layer.id}`
        const zonesId = `zones-${layer.id}`

        if (!instance.getSource(coverageId)) {
          instance.addSource(coverageId, { type: 'geojson', data: layer.coverage })
          instance.addLayer({
            id: coverageId,
            type: 'line',
            source: coverageId,
            paint: { 'line-color': COVERAGE_COLOR, 'line-width': 2, 'line-dasharray': [2, 2] },
          })
        }

        const data: FeatureCollection = {
          type: 'FeatureCollection',
          features: zones[layer.id] ?? [],
        }
        const existing = instance.getSource(zonesId) as GeoJSONSource | undefined
        if (existing) {
          existing.setData(data)
        } else {
          // First legend entry for now. Layers with several classes will need one colour per class.
          const color = layer.legend[0]?.color ?? COVERAGE_COLOR
          instance.addSource(zonesId, { type: 'geojson', data })
          instance.addLayer({
            id: `${zonesId}-fill`,
            type: 'fill',
            source: zonesId,
            paint: { 'fill-color': color, 'fill-opacity': 0.35 },
          })
          instance.addLayer({
            id: `${zonesId}-line`,
            type: 'line',
            source: zonesId,
            paint: { 'line-color': color, 'line-width': 2 },
          })
        }

        // Hiding changes how a layer is drawn, not its data, so a layout property is enough.
        const visibility = visible[layer.id] ? 'visible' : 'none'
        for (const id of [coverageId, `${zonesId}-fill`, `${zonesId}-line`]) {
          instance.setLayoutProperty(id, 'visibility', visibility)
        }
      }
    }
    // MapLibre only accepts sources and layers after the style has loaded.
    if (instance.isStyleLoaded()) draw()
    else instance.once('load', draw)
  }, [layers, zones, visible])

  return <div ref={container} className="map" data-testid="map" />
}