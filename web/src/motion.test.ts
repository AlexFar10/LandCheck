import { describe, expect, it } from 'vitest'
import { FLIGHT, easeInOutCubic } from './motion'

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
