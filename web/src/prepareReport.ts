import { getRasterImage, getZone, getZones, getZonesAt } from './api'
import { groupByModule, pointStatus } from './evidence'
import { MAP_PIXELS, exportStyle, exportView } from './exportStyle'
import { drawsRaster, isUnclassified } from './legendStyle'
import type { CoverageStatus, Layer, Place, ZoneDetail, ZonesResponse } from './types'

export interface ExportRequest {
  place: Place
  /** The address the place came from, when it was found by address search (#70). */
  address?: string | null
  /** The zone selected on the map, if any. */
  zone: ZoneDetail | null
  layers: Layer[]
  visible: Record<string, boolean>
}

/** What one visible layer says about the place. */
export interface LayerEvidence {
  layer: Layer
  /** The layer's zones there, usually one. Empty: `status` says why. */
  zones: ZoneDetail[]
  status: CoverageStatus
  /** The map drew a zone of this layer grey, so the legend names that grey. */
  unclassified: boolean
}

export interface Report {
  place: Place
  address: string | null
  /** YYYY-MM-DD, in the analyst's time zone. */
  exportedOn: string
  layers: Layer[]
  /** The visible layers, in the order of the evidence panel. */
  evidence: LayerEvidence[]
  map: { image: string; basemap: boolean; widthM: number }
}

export function isoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** "Save as PDF" suggests the page title as the file name. The address stays out of it. */
export function reportTitle({ place, exportedOn }: Pick<Report, 'place' | 'exportedOn'>): string {
  return `Land Check evidence ${place.lat.toFixed(4)}, ${place.lng.toFixed(4)} ${exportedOn}`
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function loadEvidence(
  { place, zone, layers }: ExportRequest,
  visible: Layer[],
  signal: AbortSignal,
): Promise<Omit<LayerEvidence, 'unclassified'>[]> {
  const response = await getZonesAt(place.lng, place.lat, signal)
  return Promise.all(
    visible.map(async (layer) => {
      const ids = response.features
        .filter((feature) => feature.properties.layer_id === layer.id)
        .map((feature) => String(feature.id))
      // The map's tiles round zone edges, so a click on an edge can be just outside the zone it
      // selected. The zone on screen is always in the report.
      if (zone && zone.properties.layer_id === layer.id && !ids.includes(String(zone.id)))
        ids.unshift(String(zone.id))
      const zones = await Promise.all(ids.map((id) => getZone(id, signal)))
      return { layer, zones, status: pointStatus(layer, response) }
    }),
  ).then((evidence) =>
    // The panel's order: by module.
    groupByModule(layers).flatMap((group) =>
      evidence.filter((item) => group.layers.includes(item.layer)),
    ),
  )
}

/** Loads everything the PDF shows. Rejects if any layer, zone or evidence cannot be loaded, so
 * there is never a partial report. Only the basemap may be missing, and the report says so. */
export async function prepareReport(request: ExportRequest, signal: AbortSignal): Promise<Report> {
  const { place, zone, layers } = request
  const visible = layers.filter((layer) => request.visible[layer.id])
  const selected = zone?.geometry ?? null
  const view = exportView(place, selected)

  const loadZones = async () => {
    const zones: Record<string, ZonesResponse> = {}
    await Promise.all(
      visible
        .filter((layer) => !drawsRaster(layer))
        .map(async (layer) => {
          zones[layer.id] = await getZones(view.bbox, layer.id, signal)
        }),
    )
    return zones
  }
  const loadRasters = async () => {
    const rasters: Record<string, string> = {}
    // One at a time: the API draws at most two images at once for everyone (PRD 12.10).
    for (const layer of visible) {
      if (!drawsRaster(layer) || !layer.raster) continue
      rasters[layer.id] = await dataUrl(
        await getRasterImage(layer.raster.url, view.bbox, MAP_PIXELS, signal),
      )
    }
    return rasters
  }
  const [evidence, zones, rasters] = await Promise.all([
    loadEvidence(request, visible, signal),
    loadZones(),
    loadRasters(),
  ])

  // Loaded on demand: MapLibre needs WebGL, which the tests' jsdom lacks.
  const { drawExportMap } = await import('./exportMap')
  const style = exportStyle({ all: layers, visible, zones, rasters }, view, place, selected)
  const map = await drawExportMap(style, view, signal)
  return {
    place,
    address: request.address ?? null,
    exportedOn: isoDate(new Date()),
    layers,
    evidence: evidence.map((item) => ({
      ...item,
      unclassified: (zones[item.layer.id]?.features ?? []).some((feature) =>
        isUnclassified(item.layer, feature.properties),
      ),
    })),
    map: { ...map, widthM: view.widthM },
  }
}
