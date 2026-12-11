import { describe, expect, it } from 'vitest'
import { MAP_CSS, MAP_PIXELS, exportView } from './exportStyle'

const place = { lng: 27.8, lat: 45.63 }

describe('exportView', () => {
  it('shows 3 km around a place, centred on it', () => {
    const { bbox, center, widthM } = exportView(place, null)
    expect(widthM).toBeCloseTo(3000)
    expect(center[0]).toBeCloseTo(place.lng)
    expect(center[1]).toBeCloseTo(place.lat)
    // 3 km at 45.63° N is about 0.0385° of longitude.
    expect(bbox[2] - bbox[0]).toBeCloseTo(0.0385, 3)
  })

  it("covers the bbox at MapLibre's zoom, so raster.png lines up", () => {
    const { bbox, zoom } = exportView(place, null)
    const worldPx = 512 * 2 ** zoom
    expect(((bbox[2] - bbox[0]) / 360) * worldPx).toBeCloseTo(MAP_CSS.width)
    const y = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)
    expect((y(bbox[3]) - y(bbox[1])) * worldPx).toBeCloseTo(MAP_CSS.height)
  })

  it('holds the whole of a large selected zone', () => {
    const zone = {
      type: 'Polygon' as const,
      coordinates: [[[27.7, 45.5], [27.75, 45.5], [27.75, 45.8], [27.7, 45.8], [27.7, 45.5]]],
    }
    const [west, south, east, north] = exportView({ lng: 27.7, lat: 45.5 }, zone).bbox
    expect(west).toBeLessThan(27.7)
    expect(south).toBeLessThan(45.5)
    expect(east).toBeGreaterThan(27.75)
    expect(north).toBeGreaterThan(45.8)
  })

  it('stays within the sizes raster.png accepts', () => {
    expect(Math.max(MAP_PIXELS.width, MAP_PIXELS.height)).toBeLessThanOrEqual(4096)
  })
})
