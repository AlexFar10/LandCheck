import { describe, expect, it } from 'vitest'
import { escapeHtml, formatPlace } from './format'

describe('escapeHtml', () => {
  it('escapes markup and keeps the CEMS citation readable', () => {
    expect(escapeHtml('<img src="x">&')).toBe('&lt;img src=&quot;x&quot;&gt;&amp;')
    expect(escapeHtml('(© 2024 European Union), [EMSR758]')).toBe('(© 2024 European Union), [EMSR758]')
  })
})

describe('formatPlace', () => {
  it('writes a clicked place as latitude then longitude, with hemispheres', () => {
    expect(formatPlace({ lng: 27.655, lat: 45.505 })).toBe('45.5050° N, 27.6550° E')
    expect(formatPlace({ lng: -0.5, lat: -1.25 })).toBe('1.2500° S, 0.5000° W')
  })
})
