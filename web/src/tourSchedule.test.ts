import { describe, expect, it } from 'vitest'
import { NEW_GUIDE, REMIND_EVERY_MS, parseGuideRecord, shouldOpenGuide } from './tourSchedule'

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 8, 12)

describe('the guide schedule (#137)', () => {
  it('reminds every 14 days', () => {
    expect(REMIND_EVERY_MS).toBe(14 * DAY)
  })

  it('opens on the first visit', () => {
    expect(shouldOpenGuide(NEW_GUIDE, NOW)).toBe(true)
  })

  it('stays closed until 14 days have passed, and opens from that moment', () => {
    const seen = (ago: number) => ({ lastShown: NOW - ago, remind: true })
    expect(shouldOpenGuide(seen(0), NOW)).toBe(false)
    expect(shouldOpenGuide(seen(13 * DAY), NOW)).toBe(false)
    expect(shouldOpenGuide(seen(14 * DAY - 1), NOW)).toBe(false)
    expect(shouldOpenGuide(seen(14 * DAY), NOW)).toBe(true)
    expect(shouldOpenGuide(seen(90 * DAY), NOW)).toBe(true)
  })

  it('never opens by itself when the reminder is off, however long ago it was shown', () => {
    expect(shouldOpenGuide({ lastShown: NOW - 2 * DAY, remind: false }, NOW)).toBe(false)
    expect(shouldOpenGuide({ lastShown: NOW - 400 * DAY, remind: false }, NOW)).toBe(false)
    expect(shouldOpenGuide({ lastShown: null, remind: false }, NOW)).toBe(false)
  })

  it('opens when the last-shown time is in the future, because the clock was changed', () => {
    expect(shouldOpenGuide({ lastShown: NOW + DAY, remind: true }, NOW)).toBe(true)
  })
})

describe('parseGuideRecord', () => {
  it('reads a stored record', () => {
    expect(parseGuideRecord(JSON.stringify({ lastShown: NOW, remind: false }))).toEqual({
      lastShown: NOW,
      remind: false,
    })
  })

  it('treats a missing or malformed record as a new browser', () => {
    expect(parseGuideRecord(null)).toEqual(NEW_GUIDE)
    expect(parseGuideRecord('not json')).toEqual(NEW_GUIDE)
    expect(parseGuideRecord('null')).toEqual(NEW_GUIDE)
    expect(parseGuideRecord('42')).toEqual(NEW_GUIDE)
    expect(parseGuideRecord(JSON.stringify({ lastShown: 'yesterday', remind: 'no' }))).toEqual(NEW_GUIDE)
  })
})
