import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RECENT_MAX,
  RECENT_STORAGE_KEY,
  addRecent,
  parseRecent,
  readRecent,
  writeRecent,
} from './recentPlaces'

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('parseRecent', () => {
  it('reads a stored list of points', () => {
    const raw = JSON.stringify([
      { lng: 27.6918, lat: 45.5561 },
      { lng: 28.0343, lat: 45.4359 },
    ])
    expect(parseRecent(raw)).toEqual([
      { lng: 27.6918, lat: 45.5561 },
      { lng: 28.0343, lat: 45.4359 },
    ])
  })

  it('keeps only the point, never any other field such as an address', () => {
    const raw = JSON.stringify([{ lng: 27.69, lat: 45.55, label: 'Strada Gării 1, Pechea' }])
    expect(parseRecent(raw)).toEqual([{ lng: 27.69, lat: 45.55 }])
  })

  it('drops damaged entries and anything that is not a list', () => {
    expect(parseRecent(null)).toEqual([])
    expect(parseRecent('not json')).toEqual([])
    expect(parseRecent('{"lng":1,"lat":2}')).toEqual([])
    const raw = JSON.stringify([
      { lng: 'x', lat: 45 },
      { lng: 27.7, lat: 91 },
      { lng: 181, lat: 45 },
      null,
      { lng: 27.7, lat: 45.6 },
    ])
    expect(parseRecent(raw)).toEqual([{ lng: 27.7, lat: 45.6 }])
  })

  it(`lists at most ${RECENT_MAX} places`, () => {
    const raw = JSON.stringify(Array.from({ length: 8 }, (_, i) => ({ lng: 27 + i / 10, lat: 45 })))
    expect(parseRecent(raw)).toHaveLength(RECENT_MAX)
  })
})

describe('addRecent', () => {
  it('puts the new place first', () => {
    const list = [{ lng: 28, lat: 45.4 }]
    expect(addRecent(list, { lng: 27.7, lat: 45.6 })).toEqual([
      { lng: 27.7, lat: 45.6 },
      { lng: 28, lat: 45.4 },
    ])
  })

  it('moves a place already listed to the top instead of repeating it', () => {
    const list = [
      { lng: 28, lat: 45.4 },
      { lng: 27.7, lat: 45.6 },
    ]
    expect(addRecent(list, { lng: 27.700001, lat: 45.600001 })).toEqual([
      { lng: 27.700001, lat: 45.600001 },
      { lng: 28, lat: 45.4 },
    ])
  })

  it(`drops the oldest place past ${RECENT_MAX}`, () => {
    let list = addRecent([], { lng: 27, lat: 45 })
    for (let i = 1; i <= RECENT_MAX; i++) list = addRecent(list, { lng: 27 + i / 10, lat: 45 })
    expect(list).toHaveLength(RECENT_MAX)
    expect(list.at(-1)).toEqual({ lng: 27.1, lat: 45 })
  })

  it('ignores a point that is not a place', () => {
    const list = [{ lng: 28, lat: 45.4 }]
    expect(addRecent(list, { lng: Number.NaN, lat: 45 })).toBe(list)
  })
})

describe('storage', () => {
  it('writes and reads the list back', () => {
    expect(writeRecent([{ lng: 27.7, lat: 45.6 }])).toBe(true)
    expect(readRecent()).toEqual([{ lng: 27.7, lat: 45.6 }])
  })

  it('removes the key when the list is cleared', () => {
    writeRecent([{ lng: 27.7, lat: 45.6 }])
    writeRecent([])
    expect(window.localStorage.getItem(RECENT_STORAGE_KEY)).toBeNull()
  })

  it('treats blocked storage as an empty list, never an error', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readRecent()).toEqual([])
    expect(writeRecent([{ lng: 27.7, lat: 45.6 }])).toBe(false)
  })
})
