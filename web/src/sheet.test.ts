import { describe, expect, it } from 'vitest'
import { COMPARE_FULL_ROWS, SHEET_ROWS, sheetRows, stepSheet, tapSheet } from './sheet'

describe('phone sheet sizes', () => {
  it('steps one size at a time and stops at the ends', () => {
    expect(stepSheet('peek', 1)).toBe('half')
    expect(stepSheet('half', 1)).toBe('full')
    expect(stepSheet('full', 1)).toBe('full')
    expect(stepSheet('full', -1)).toBe('half')
    expect(stepSheet('peek', -1)).toBe('peek')
  })

  it('cycles on a tap: open, enlarge, back to the map', () => {
    expect(tapSheet('peek')).toBe('half')
    expect(tapSheet('half')).toBe('full')
    expect(tapSheet('full')).toBe('peek')
  })

  it('keeps the same four rows in every size, so the change can animate', () => {
    for (const rows of Object.values(SHEET_ROWS)) {
      expect(rows).toMatch(/^max-\[900px\]:grid-rows-\[minmax\(0,1fr\)_auto_[^_]+_auto\]$/)
    }
  })

  it('keeps the same rows while comparing, except full, which leaves the map taller (#159)', () => {
    expect(sheetRows('peek', true)).toBe(SHEET_ROWS.peek)
    expect(sheetRows('half', true)).toBe(SHEET_ROWS.half)
    expect(sheetRows('full', false)).toBe(SHEET_ROWS.full)
    expect(sheetRows('full', true)).toBe(COMPARE_FULL_ROWS)
    expect(COMPARE_FULL_ROWS).toMatch(/^max-\[900px\]:grid-rows-\[minmax\(0,1fr\)_auto_max\(42%,calc\(100%-26rem\)\)_auto\]$/)
    // Still the same four tracks, so the change animates.
    expect(COMPARE_FULL_ROWS.split('_')).toHaveLength(SHEET_ROWS.full.split('_').length)
  })
})
