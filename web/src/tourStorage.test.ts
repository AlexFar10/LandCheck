import { afterEach, describe, expect, it, vi } from 'vitest'
import { NEW_GUIDE } from './tourSchedule'
import { GUIDE_STORAGE_KEY, readGuide, writeGuide } from './tourStorage'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('guide storage (#137)', () => {
  it('keeps the record in this browser under one key, with nothing about the account', () => {
    expect(writeGuide({ lastShown: 1000, remind: false })).toBe(true)
    expect(JSON.parse(window.localStorage.getItem(GUIDE_STORAGE_KEY) ?? '')).toEqual({
      lastShown: 1000,
      remind: false,
    })
    expect(readGuide()).toEqual({ record: { lastShown: 1000, remind: false }, saved: true })
  })

  it('reads an empty browser as one that has not seen the guide', () => {
    window.localStorage.clear()
    expect(readGuide()).toEqual({ record: NEW_GUIDE, saved: true })
  })

  it('does not throw when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    expect(readGuide()).toEqual({ record: NEW_GUIDE, saved: false })
    expect(writeGuide({ lastShown: 1, remind: true })).toBe(false)
  })
})
