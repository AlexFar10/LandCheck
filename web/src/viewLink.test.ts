import { describe, expect, it } from 'vitest'
import {
  formatViewHash,
  initialViewHash,
  parseViewHash,
  rememberViewForSignIn,
  takeViewFromSignIn,
} from './viewLink'

describe('view link', () => {
  it('round-trips a place, a zone and the layers', () => {
    const view = {
      at: { lng: 27.812345678, lat: 45.630111 },
      zone: { id: 'flood-0001', layerId: 'flood' },
      layers: ['flood', 'ndvi_2024'],
    }
    const hash = formatViewHash(view)
    expect(hash).toBe('#at=27.81235,45.63011&zone=flood-0001&layer=flood&layers=flood,ndvi_2024')
    expect(parseViewHash(hash)).toEqual({ ...view, at: { lng: 27.81235, lat: 45.63011 } })
  })

  it('writes nothing for the default view, and an empty list when every layer is off', () => {
    expect(formatViewHash({ at: null, zone: null, layers: null })).toBe('')
    expect(formatViewHash({ at: null, zone: null, layers: [] })).toBe('#layers=')
    expect(parseViewHash('#layers=')).toEqual({ at: null, zone: null, layers: [] })
  })

  it('ignores what it cannot read, so a bad link opens the default view', () => {
    expect(parseViewHash('')).toEqual({ at: null, zone: null, layers: null })
    expect(parseViewHash('#at=abc,1').at).toBeNull()
    expect(parseViewHash('#at=200,45').at).toBeNull()
    expect(parseViewHash('#at=27.8').at).toBeNull()
    // A zone needs its place.
    expect(parseViewHash('#zone=z&layer=l').zone).toBeNull()
  })

  it('never stores a searched address, only a point', () => {
    const hash = formatViewHash({ at: { lng: 27.8, lat: 45.6 }, zone: null, layers: null })
    expect(hash).toBe('#at=27.8,45.6')
  })
})

describe('a shared link through Google sign-in', () => {
  it('keeps the view in this tab for the round trip, once', () => {
    rememberViewForSignIn('#at=27.8,45.6&layers=a')
    // Back from Google, the address has no fragment.
    expect(initialViewHash()).toBe('#at=27.8,45.6&layers=a')
    expect(takeViewFromSignIn()).toBe('')
  })

  it("prefers the address's own fragment", () => {
    rememberViewForSignIn('#at=1,1')
    window.history.replaceState(null, '', '/#at=2,2')
    expect(initialViewHash()).toBe('#at=2,2')
    window.history.replaceState(null, '', '/')
  })

  it('keeps nothing when there is no view', () => {
    rememberViewForSignIn('')
    expect(takeViewFromSignIn()).toBe('')
  })
})

describe('compare in the view link', () => {
  it('keeps the two compared layers, left then right', () => {
    const hash = formatViewHash({ at: null, zone: null, layers: null, compare: ['cems', 's1'] })
    expect(hash).toBe('#compare=cems,s1')
    expect(parseViewHash(hash).compare).toEqual(['cems', 's1'])
  })

  it('ignores a pair that is not two different layers', () => {
    expect(parseViewHash('#compare=cems').compare).toBeUndefined()
    expect(parseViewHash('#compare=cems,cems').compare).toBeUndefined()
    expect(parseViewHash('#compare=cems,').compare).toBeUndefined()
    expect(parseViewHash('#compare=a,b,c').compare).toBeUndefined()
  })
})

describe('pages in the view link (#146)', () => {
  it('names the page first, and keeps the place and layers behind it', () => {
    const view = { at: { lng: 27.8, lat: 45.6 }, zone: null, layers: ['flood'], page: 'ground' as const }
    const hash = formatViewHash(view)
    expect(hash).toBe('#page=ground&at=27.8,45.6&layers=flood')
    expect(parseViewHash(hash)).toEqual(view)
  })

  it('opens the map for the map itself and for a page it does not know', () => {
    expect(formatViewHash({ at: null, zone: null, layers: null })).toBe('')
    expect(parseViewHash('#page=map').page).toBeUndefined()
    expect(parseViewHash('#page=admin').page).toBeUndefined()
    expect(parseViewHash('#page=').page).toBeUndefined()
    for (const page of ['overview', 'flood', 'ground', 'vegetation', 'sources'])
      expect(parseViewHash(`#page=${page}`).page).toBe(page)
  })
})
