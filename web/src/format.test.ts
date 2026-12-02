import { describe, expect, it } from 'vitest'
import { escapeHtml } from './format'

describe('escapeHtml', () => {
  it('escapes markup and keeps the CEMS citation readable', () => {
    expect(escapeHtml('<img src="x">&')).toBe('&lt;img src=&quot;x&quot;&gt;&amp;')
    expect(escapeHtml('(© 2024 European Union), [EMSR758]')).toBe('(© 2024 European Union), [EMSR758]')
  })
})
