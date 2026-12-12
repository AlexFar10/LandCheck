/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DISCLAIMER } from './copy'

// What search results and shared links show (#180). The server adds the parts that need the
// site's address (landcheck/api/seo.py). Tests run from web/.
const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
const image = readFileSync(join(process.cwd(), 'public', 'og-image.png'))

const head = indexHtml.slice(0, indexHtml.indexOf('</head>'))
const meta = (attr: 'name' | 'property', key: string) => {
  const found = [...head.matchAll(new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`, 'g'))]
  expect(found, key).toHaveLength(1)
  return found[0][1]
}
const title = head.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
const noscript = indexHtml.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1].replace(/\s+/g, ' ') ?? ''

describe('search and link previews (#180)', () => {
  it('has a title and a description short enough for a search result', () => {
    expect(title).toMatch(/^Land Check · /)
    expect(title.length).toBeLessThanOrEqual(60)
    const description = meta('name', 'description')
    expect(description.length).toBeGreaterThan(70)
    expect(description.length).toBeLessThanOrEqual(160)
  })

  it('gives shared links the same title and description, and a large preview image', () => {
    expect(meta('property', 'og:title')).toBe(title)
    expect(meta('property', 'og:description')).toBe(meta('name', 'description'))
    expect(meta('property', 'og:site_name')).toBe('Land Check')
    expect(meta('property', 'og:type')).toBe('website')
    expect(meta('name', 'twitter:card')).toBe('summary_large_image')
    expect(meta('property', 'og:image:width')).toBe('1200')
    expect(meta('property', 'og:image:height')).toBe('630')
    expect(meta('property', 'og:image:alt')).toMatch(/^Land Check: /)
  })

  it('writes no site address: the server adds the canonical link and og:url', () => {
    expect(indexHtml).not.toMatch(/https?:\/\//)
    expect(indexHtml).not.toMatch(/rel="canonical"|og:url"|property="og:image"/)
  })

  it('says what Land Check is, and that it is screening only, without JavaScript', () => {
    expect(noscript).toContain('<h1>Land Check</h1>')
    expect(noscript).toContain('Pechea, Galați County')
    expect(noscript).toContain(DISCLAIMER)
  })

  it('claims nothing the app cannot back', () => {
    const copy = [title, meta('name', 'description'), meta('property', 'og:image:alt'), noscript].join(' ')
    // The disclaimer names underwriting only to say this is not it.
    expect(copy).not.toMatch(/\b(safe|safety|risk score|guaranteed?|certified|premiums?)\b/i)
  })

  it('ships the preview image as a 1200 × 630 PNG', () => {
    expect(image.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(image.toString('latin1', 12, 16)).toBe('IHDR')
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630])
    expect(image.length).toBeLessThan(200 * 1024)
  })
})
