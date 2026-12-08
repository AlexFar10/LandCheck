import { describe, expect, it } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { syncMaps } from './syncMaps'

// A stand-in with the few calls syncMaps uses. jumpTo moves it and fires "move" without an
// originalEvent, like MapLibre does for a move made in code.
function fakeMap(lng: number, lat: number, zoom: number) {
  const handlers = new Set<(event: { originalEvent?: unknown }) => void>()
  const map = {
    lng,
    lat,
    zoom,
    getCenter: () => ({ lng: map.lng, lat: map.lat }),
    getZoom: () => map.zoom,
    getBearing: () => 0,
    getPitch: () => 0,
    jumpTo: ({ center, zoom: z }: { center: [number, number]; zoom: number }) => {
      map.move(center[0], center[1], z)
    },
    move: (x: number, y: number, z: number, originalEvent?: unknown) => {
      map.lng = x
      map.lat = y
      map.zoom = z
      handlers.forEach((handler) => handler({ originalEvent }))
    },
    on: (_: string, handler: (event: { originalEvent?: unknown }) => void) => handlers.add(handler),
    off: (_: string, handler: (event: { originalEvent?: unknown }) => void) => handlers.delete(handler),
  }
  return map
}
const asMap = (m: ReturnType<typeof fakeMap>) => m as unknown as MapLibreMap

describe('syncMaps', () => {
  it("starts the right map on the left map's view and follows the left map's flight", () => {
    const left = fakeMap(27.803, 45.63, 11)
    const right = fakeMap(27.803, 45.63, 11)
    syncMaps(asMap(left), asMap(right))
    // Steps of the left map's flight to a linked place.
    left.move(27.9, 45.55, 12)
    left.move(28.0343, 45.4359, 13)
    expect([right.lng, right.lat, right.zoom]).toEqual([28.0343, 45.4359, 13])
  })

  it("does not let the right map's own moves while loading stop the left map's flight", () => {
    const left = fakeMap(27.803, 45.63, 11)
    const right = fakeMap(27.803, 45.63, 11)
    syncMaps(asMap(left), asMap(right))
    left.move(27.9, 45.55, 12)
    // The right map settles by itself (a resize while it loads): no person moved it.
    right.move(27.803, 45.63, 11)
    expect([left.lng, left.lat, left.zoom]).toEqual([27.9, 45.55, 12])
    left.move(28.0343, 45.4359, 13)
    expect([left.lng, left.lat, left.zoom]).toEqual([28.0343, 45.4359, 13])
  })

  it('copies a move a person makes on the right map to the left map, without an echo', () => {
    const left = fakeMap(27.803, 45.63, 11)
    const right = fakeMap(27.803, 45.63, 11)
    syncMaps(asMap(left), asMap(right))
    right.move(27.7, 45.6, 12, new MouseEvent('mousemove'))
    expect([left.lng, left.lat, left.zoom]).toEqual([27.7, 45.6, 12])
    expect([right.lng, right.lat, right.zoom]).toEqual([27.7, 45.6, 12])
  })

  it('stops syncing when cleaned up', () => {
    const left = fakeMap(27.803, 45.63, 11)
    const right = fakeMap(27.803, 45.63, 11)
    const stop = syncMaps(asMap(left), asMap(right))
    stop()
    left.move(28, 45.4, 13)
    expect(right.zoom).toBe(11)
  })
})
