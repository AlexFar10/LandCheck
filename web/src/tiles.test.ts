import { describe, expect, it } from 'vitest'
import { tileUrl } from './tiles'

describe('tileUrl', () => {
  it('makes the API path absolute and keeps the placeholders', () => {
    expect(tileUrl('/api/v1/tiles/flood_v1/{z}/{x}/{y}.mvt', 'https://landcheck.example')).toBe(
      'https://landcheck.example/api/v1/tiles/flood_v1/{z}/{x}/{y}.mvt',
    )
  })

  it('leaves a full URL as it is', () => {
    const url = 'https://tiles.example/flood_v1/{z}/{x}/{y}.mvt'
    expect(tileUrl(url, 'https://landcheck.example')).toBe(url)
  })

  it('uses the page origin by default', () => {
    expect(tileUrl('/api/v1/tiles/a/{z}/{x}/{y}.mvt')).toBe(
      `${window.location.origin}/api/v1/tiles/a/{z}/{x}/{y}.mvt`,
    )
  })
})
