import type { Map as MapLibreMap } from 'maplibre-gl'

/** A map view that another map can take over. */
export interface Camera {
  center: [number, number]
  zoom: number
  bearing: number
  pitch: number
}

export function cameraOf(instance: MapLibreMap): Camera {
  const { lng, lat } = instance.getCenter()
  return {
    center: [lng, lat],
    zoom: instance.getZoom(),
    bearing: instance.getBearing(),
    pitch: instance.getPitch(),
  }
}
