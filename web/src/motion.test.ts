import { describe, expect, it } from 'vitest'
import { FLIGHT, FLIGHT_MS, easeInOutCubic, flightDuration } from './motion'

describe('easeInOutCubic', () => {
  it('starts slow, is fastest in the middle and lands softly', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5)
    // Slow start and slow end: the first and last tenth cover little ground.
    expect(easeInOutCubic(0.1)).toBeLessThan(0.01)
    expect(1 - easeInOutCubic(0.9)).toBeLessThan(0.01)
    // Always moving forward.
    let last = 0
    for (let t = 0.05; t <= 1; t += 0.05) {
      expect(easeInOutCubic(t)).toBeGreaterThanOrEqual(last)
      last = easeInOutCubic(t)
    }
  })

  it('clamps outside 0 to 1', () => {
    expect(easeInOutCubic(-1)).toBe(0)
    expect(easeInOutCubic(2)).toBe(1)
  })

  it('never asks MapLibre to ignore reduced motion', () => {
    expect('essential' in FLIGHT).toBe(false)
  })
})

describe('flightDuration', () => {
  const pechea = { lng: 27.803, lat: 45.63, zoom: 11 }
  const galati = { lng: 28.0343, lat: 45.4359, zoom: 13 }

  it('flies from Pechea to Galati within the cap, so MapLibre never turns it into a jump', () => {
    // MapLibre's own length for this flight is about 4.1 s on a laptop-sized map and 4.8 s on a
    // phone, over the old 4 s maxDuration, which made the map jump (#134 review).
    const ms = flightDuration(pechea, galati)
    expect(ms).toBeGreaterThan(FLIGHT_MS.min)
    expect(ms).toBeLessThanOrEqual(FLIGHT_MS.max)
  })

  it('is longer for a farther place, and capped for any distance', () => {
    const near = flightDuration(pechea, { ...pechea, lng: 27.81, zoom: 13 })
    expect(near).toBeLessThan(flightDuration(pechea, galati))
    const bucharest = { lng: 26.1, lat: 44.43, zoom: 13 }
    expect(flightDuration(pechea, bucharest)).toBe(FLIGHT_MS.max)
    expect(flightDuration(pechea, pechea)).toBe(FLIGHT_MS.min)
  })

  it('leaves the length to flightDuration, not to MapLibre speed and maxDuration', () => {
    expect('speed' in FLIGHT).toBe(false)
    expect('maxDuration' in FLIGHT).toBe(false)
  })
})
