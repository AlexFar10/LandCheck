import { describe, expect, it } from 'vitest'
import { SHEET_ROWS, stepSheet, tapSheet } from './sheet'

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
})
