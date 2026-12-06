import { describe, expect, it } from 'vitest'
import { BASEMAP_STYLE, PILOT_CENTER, PILOT_ZOOM, SEARCH_ZOOM } from './basemap'
import { displayValue } from './format'

// Metres one screen pixel covers at a zoom level and latitude (512 px web mercator tiles).
const metresPerPixel = (zoom: number, lat: number) =>
  (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom)

describe('basemap', () => {
  it('shows the area around a searched address, not one field (#112)', () => {
    const lat = PILOT_CENTER[1]
    // A 640 px wide map, as at 1440 px with both panels open.
    const across = 640 * metresPerPixel(SEARCH_ZOOM, lat)
    expect(across).toBeGreaterThan(3_000) // a village and its mapped zones
    expect(across).toBeLessThan(10_000) // still the area around the address
    // A 200 m cell is still at least 20 px wide.
    expect(200 / metresPerPixel(SEARCH_ZOOM, lat)).toBeGreaterThanOrEqual(20)
    expect(SEARCH_ZOOM).toBeGreaterThan(PILOT_ZOOM)
  })

  it('is centred on Pechea in [lon, lat] order', () => {
    const [lon, lat] = PILOT_CENTER
    expect(lon).toBeCloseTo(27.8, 1)
    expect(lat).toBeCloseTo(45.63, 1)
  })

  it('every basemap source has an attribution', () => {
    for (const source of Object.values(BASEMAP_STYLE.sources)) {
      expect('attribution' in source && source.attribution).toMatch(/OpenStreetMap/)
    }
  })
})

describe('displayValue', () => {
  it('shows null and undefined as "Not available"', () => {
    expect(displayValue(null)).toBe('Not available')
    expect(displayValue(undefined)).toBe('Not available')
  })

  it('keeps real zeros', () => {
    expect(displayValue(0)).toBe('0')
  })
})
