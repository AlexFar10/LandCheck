import { Map as MapLibreMap } from 'maplibre-gl'
import type { StyleSpecification } from 'maplibre-gl'
import './maplibre-worker'
import { MAP_CSS, MAP_PIXEL_RATIO, type ExportView } from './exportStyle'
import { registerHatch } from './legendStyle'

/** How long the export waits for OpenStreetMap before it draws the map without it. */
export const BASEMAP_TIMEOUT_MS = 15_000
const BASEMAP = 'osm'

export interface MapImage {
  /** PNG data URL. */
  image: string
  /** False when the basemap did not load, so the map shows only the layers. */
  basemap: boolean
}

/**
 * Draws the map off screen and returns it as an image. A basemap that fails or takes too long is
 * left out as a whole. Anything else that fails rejects, so a layer is never silently missing.
 */
export async function drawExportMap(
  style: StyleSpecification,
  view: ExportView,
  signal: AbortSignal,
): Promise<MapImage> {
  signal.throwIfAborted()
  const container = document.createElement('div')
  container.setAttribute('aria-hidden', 'true')
  container.inert = true
  // Off screen, not hidden: a hidden container has no size to draw at.
  container.style.cssText = `position:fixed;left:-10000px;top:0;width:${MAP_CSS.width}px;height:${MAP_CSS.height}px`
  document.body.append(container)

  let map: MapLibreMap | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort = () => {}
  try {
    const instance = new MapLibreMap({
      container,
      style,
      center: view.center,
      zoom: view.zoom,
      interactive: false,
      attributionControl: false, // the credits are text under the map
      fadeDuration: 0,
      pixelRatio: MAP_PIXEL_RATIO,
      // Lets the drawn map be read back after the frame.
      canvasContextAttributes: { preserveDrawingBuffer: true },
    })
    map = instance
    registerHatch(instance)
    let basemap = true
    await new Promise<void>((resolve, reject) => {
      const dropBasemap = () => {
        if (!basemap) return
        basemap = false
        try {
          instance.removeLayer(BASEMAP)
          instance.removeSource(BASEMAP)
        } catch (err) {
          reject(err)
        }
      }
      onAbort = () => reject(signal.reason)
      signal.addEventListener('abort', onAbort)
      timer = setTimeout(dropBasemap, BASEMAP_TIMEOUT_MS)
      instance.on('error', (e) => {
        const { sourceId, error } = e as { sourceId?: string; error?: { message?: string } }
        // Half a basemap would look like a finding, so one lost tile drops all of it.
        if (sourceId === BASEMAP) dropBasemap()
        else reject(new Error(error?.message ?? 'The map could not be drawn.'))
      })
      // Every source has loaded and the last frame is drawn.
      instance.on('idle', () => resolve())
    })
    return { image: instance.getCanvas().toDataURL('image/png'), basemap }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
    map?.remove()
    container.remove()
  }
}
