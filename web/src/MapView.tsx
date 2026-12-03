import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, Marker, NavigationControl, ScaleControl } from 'maplibre-gl'
import type { GeoJSONSource, PointLike } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import './maplibre-worker'
import { BASEMAP_STYLE, PILOT_CENTER, PILOT_ZOOM } from './basemap'
import { escapeHtml } from './format'
import {
  COVERAGE_COLOR,
  COVERAGE_DASH,
  OUTLINE_WIDTH,
  outlineDashes,
  zoneColor,
  zoneLineOpacity,
  zoneOpacity,
} from './legendStyle'
import type { Layer, Zone } from './types'

const SELECTED_COLOR = '#111827'

interface Props {
  layers: Layer[]
  zones: Record<string, Zone[]>
  visible: Record<string, boolean>
  selectedId: string | null
  /** A clicked place that has no zone. */
  point?: { lng: number; lat: number } | null
  onSelect: (zoneId: string | null) => void
  onSelectPoint: (lng: number, lat: number) => void
}

/** MapLibre map centred on the pilot. Draws each layer's coverage boundary and its zones. */
export function MapView({
  layers,
  zones,
  visible,
  selectedId,
  point = null,
  onSelect,
  onSelectPoint,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  // The click handler is registered once, so it reads the latest callbacks from here.
  const onSelectRef = useRef(onSelect)
  const onSelectPointRef = useRef(onSelectPoint)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onSelectRef.current = onSelect
    onSelectPointRef.current = onSelectPoint
  }, [onSelect, onSelectPoint])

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
    // Top right, because the legend sits top left (PRD 10.5).
    instance.addControl(new NavigationControl(), 'top-right')
    // Under the zoom buttons. At the bottom the attribution line can run under it.
    instance.addControl(new ScaleControl(), 'top-right')
    // Zone fill layers currently on the map. Only these are clickable.
    const zoneFillIds = () =>
      instance
        .getStyle()
        .layers.map((l) => l.id)
        .filter((id) => id.startsWith('zones-') && id.endsWith('-fill'))

    const zoneAt = (point: PointLike) => {
      const ids = zoneFillIds()
      if (ids.length === 0) return undefined
      return instance.queryRenderedFeatures(point, { layers: ids })[0]
    }

    instance.on('click', (e) => {
      const hit = zoneAt(e.point)
      if (hit) {
        onSelectRef.current(String(hit.properties.zone_id))
      } else {
        // No zone here. The API says whether the layers looked at this place.
        const { lng, lat } = e.lngLat.wrap()
        onSelectPointRef.current(lng, lat)
      }
    })

    // Double-clicking a zone selects it like a single click. Without this the map also zooms, and
    // the next click at the same place can hit something else.
    instance.on('dblclick', (e) => {
      if (zoneAt(e.point)) e.preventDefault()
    })

    // Pointer cursor over zones, so it is clear they can be clicked.
    instance.on('mousemove', (e) => {
      instance.getCanvas().style.cursor = zoneAt(e.point) ? 'pointer' : ''
    })
    instance.once('load', () => setReady(true))
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance || !ready) return
    const draw = () => {
      // The legend shows the same outlines, so a line on the map can be matched to its layer.
      const dashes = outlineDashes(layers)
      for (const layer of layers) {
        const coverageId = `coverage-${layer.id}`
        const zonesId = `zones-${layer.id}`

        if (!instance.getSource(coverageId)) {
          instance.addSource(coverageId, { type: 'geojson', data: layer.coverage })
          instance.addLayer({
            id: coverageId,
            type: 'line',
            source: coverageId,
            paint: {
              'line-color': COVERAGE_COLOR,
              'line-width': OUTLINE_WIDTH,
              'line-dasharray': COVERAGE_DASH,
            },
          })
        }

        const data: FeatureCollection = {
          type: 'FeatureCollection',
          // MapLibre drops string feature IDs, so keep the ID as a property too.
          features: (zones[layer.id] ?? []).map((zone) => ({
            ...zone,
            properties: { ...zone.properties, zone_id: String(zone.id) },
          })),
        }
        const existing = instance.getSource(zonesId) as GeoJSONSource | undefined
        if (existing) {
          existing.setData(data)
        } else {
          // One colour per legend class. The legend names each of them.
          const color = zoneColor(layer)
          const dash = dashes[layer.id]
          // Shown on the map while the layer is visible (FR-20).
          const attribution = escapeHtml(layer.attribution)
          instance.addSource(zonesId, { type: 'geojson', data, attribution })
          instance.addLayer({
            id: `${zonesId}-fill`,
            type: 'fill',
            source: zonesId,
            // No antialiasing, so neighbouring grid cells leave no seams. Outlines are a separate layer.
            paint: { 'fill-color': color, 'fill-opacity': zoneOpacity, 'fill-antialias': false },
          })
          instance.addLayer({
            id: `${zonesId}-line`,
            type: 'line',
            source: zonesId,
            paint: {
              'line-color': color,
              'line-width': OUTLINE_WIDTH,
              'line-opacity': zoneLineOpacity,
              ...(dash ? { 'line-dasharray': dash } : {}),
            },
          })
          instance.addLayer({
            id: `${zonesId}-selected`,
            type: 'line',
            source: zonesId,
            filter: ['==', ['get', 'zone_id'], ''],
            paint: { 'line-color': SELECTED_COLOR, 'line-width': 4 },
          })
        }

        // Hiding changes how a layer is drawn, not its data, so a layout property is enough.
        const visibility = visible[layer.id] ? 'visible' : 'none'
        for (const id of [coverageId, `${zonesId}-fill`, `${zonesId}-line`, `${zonesId}-selected`]) {
          instance.setLayoutProperty(id, 'visibility', visibility)
        }
        // Only the selected zone passes this filter. '' matches nothing.
        instance.setFilter(`${zonesId}-selected`, ['==', ['get', 'zone_id'], selectedId ?? ''])
      }
    }
    draw()
  }, [ready, layers, zones, visible, selectedId])

  // Marks a clicked place that has no zone. It lets clicks through to the map.
  useEffect(() => {
    const instance = map.current
    if (!instance || !point) return
    const marker = new Marker({ color: SELECTED_COLOR }).setLngLat([point.lng, point.lat])
    marker.getElement().style.pointerEvents = 'none'
    marker.addTo(instance)
    return () => {
      marker.remove()
    }
  }, [point])

  return <div ref={container} className="map h-full w-full" data-testid="map" />
}