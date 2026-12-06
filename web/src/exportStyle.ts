import type { StyleSpecification } from 'maplibre-gl'
import type { FeatureCollection, Geometry } from 'geojson'
import type { BBox } from './api'
import { BASEMAP_STYLE } from './basemap'
import { bboxOf } from './geo'
import {
  COVERAGE_COLOR,
  COVERAGE_DASH,
  OUTLINE_WIDTH,
  RASTER_OPACITY,
  SELECTED_COLOR,
  drawsRaster,
  isGridLayer,
  outlineDashes,
  zoneColor,
  zoneLineOpacity,
  zoneOpacity,
} from './legendStyle'
import type { Layer, Place, ZonesResponse } from './types'

/** The map of the PDF export (PRD LC-34): which area it shows and how it is drawn. */

/** 180 mm at 96 dpi: the width of an A4 page inside its 15 mm margins (index.css, "Print"). */
export const MAP_CSS = { width: 680, height: 480 }
/** Three image pixels per CSS pixel, so about 290 dpi on paper. */
export const MAP_PIXEL_RATIO = 3
export const MAP_PIXELS = {
  width: MAP_CSS.width * MAP_PIXEL_RATIO,
  height: MAP_CSS.height * MAP_PIXEL_RATIO,
}
/** The map is at least this wide on the ground, so a 200 m cell is shown with its surroundings. */
const MIN_WIDTH_M = 3000
/** Space around the selected zone. */
const MARGIN = 1.3

const EARTH_RADIUS = 6378137
const WORLD = 2 * Math.PI * EARTH_RADIUS
const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const toX = (lng: number) => EARTH_RADIUS * rad(lng)
const toY = (lat: number) => EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2))
const toLng = (x: number) => deg(x / EARTH_RADIUS)
const toLat = (y: number) => deg(2 * Math.atan(Math.exp(y / EARTH_RADIUS)) - Math.PI / 2)

export interface ExportView {
  center: [number, number]
  zoom: number
  /** Exactly the area on the map, so raster.png lines up with it (PRD 12.10). */
  bbox: BBox
  /** Width on the ground at the centre. */
  widthM: number
}

/** The place, and the whole selected zone if there is one, in Web Mercator at the map's shape. */
export function exportView(place: Place, selected: Geometry | null): ExportView {
  const [west, south, east, north] = selected
    ? bboxOf(selected)
    : [place.lng, place.lat, place.lng, place.lat]
  const xs = [toX(Math.min(west, place.lng)), toX(Math.max(east, place.lng))]
  const ys = [toY(Math.min(south, place.lat)), toY(Math.max(north, place.lat))]
  const x = (xs[0] + xs[1]) / 2
  const y = (ys[0] + ys[1]) / 2
  // Web Mercator stretches distances by 1 / cos(latitude).
  const stretch = 1 / Math.cos(rad(toLat(y)))
  const aspect = MAP_CSS.width / MAP_CSS.height
  const width = Math.max(
    MIN_WIDTH_M * stretch,
    (xs[1] - xs[0]) * MARGIN,
    (ys[1] - ys[0]) * MARGIN * aspect,
  )
  const height = width / aspect
  return {
    center: [toLng(x), toLat(y)],
    // MapLibre's world is 512 px wide at zoom 0.
    zoom: Math.log2((MAP_CSS.width * WORLD) / (512 * width)),
    bbox: [
      toLng(x - width / 2),
      toLat(y - height / 2),
      toLng(x + width / 2),
      toLat(y + height / 2),
    ],
    widthM: width / stretch,
  }
}

export interface ExportLayers {
  /** Every layer, so each outline keeps the dash pattern it has in the app. */
  all: Layer[]
  visible: Layer[]
  /** The zones of each visible layer without a raster, at full geometry. */
  zones: Record<string, ZonesResponse>
  /** The raster.png of each visible layer with a raster, as a URL. */
  rasters: Record<string, string>
}

/** What the map draws: the basemap, then each visible layer as the app does, but from the full
 * zone geometry or the full-resolution raster instead of tiles. Grid cells have no outline. */
export function exportStyle(
  { all, visible, zones, rasters }: ExportLayers,
  view: ExportView,
  place: Place,
  selected: Geometry | null,
): StyleSpecification {
  const dashes = outlineDashes(all)
  const style: StyleSpecification = {
    version: 8,
    sources: { ...BASEMAP_STYLE.sources },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#ffffff' } },
      ...BASEMAP_STYLE.layers,
    ],
  }
  // tolerance 0 keeps the published shapes: MapLibre simplifies GeoJSON by default.
  const geojson = (data: FeatureCollection | Geometry) =>
    ({ type: 'geojson', data, tolerance: 0 }) as const
  const [west, south, east, north] = view.bbox

  for (const layer of visible) {
    const coverageId = `coverage-${layer.id}`
    style.sources[coverageId] = geojson(layer.coverage)
    style.layers.push({
      id: coverageId,
      type: 'line',
      source: coverageId,
      paint: {
        'line-color': COVERAGE_COLOR,
        'line-width': OUTLINE_WIDTH,
        'line-dasharray': COVERAGE_DASH,
      },
    })
    if (drawsRaster(layer)) {
      const rasterId = `raster-${layer.id}`
      style.sources[rasterId] = {
        type: 'image',
        url: rasters[layer.id],
        coordinates: [
          [west, north],
          [east, north],
          [east, south],
          [west, south],
        ],
      }
      style.layers.push({
        id: rasterId,
        type: 'raster',
        source: rasterId,
        paint: {
          'raster-opacity': RASTER_OPACITY,
          'raster-resampling': 'nearest',
          'raster-fade-duration': 0,
        },
      })
      continue
    }
    const zonesId = `zones-${layer.id}`
    const color = zoneColor(layer)
    const dash = dashes[layer.id]
    style.sources[zonesId] = geojson(zones[layer.id])
    style.layers.push({
      id: `${zonesId}-fill`,
      type: 'fill',
      source: zonesId,
      paint: { 'fill-color': color, 'fill-opacity': zoneOpacity(layer), 'fill-antialias': false },
    })
    if (!isGridLayer(layer)) {
      style.layers.push({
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
    }
  }

  if (selected) {
    style.sources.selected = geojson(selected)
    style.layers.push({
      id: 'selected',
      type: 'line',
      source: 'selected',
      paint: { 'line-color': SELECTED_COLOR, 'line-width': 3 },
    })
  }
  style.sources.place = geojson({ type: 'Point', coordinates: [place.lng, place.lat] })
  style.layers.push({
    id: 'place',
    type: 'circle',
    source: 'place',
    paint: {
      'circle-radius': 6,
      'circle-color': SELECTED_COLOR,
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  })
  return style
}
