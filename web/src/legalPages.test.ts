/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DISCLAIMER } from './copy'

// Plain static pages in public/, linked from Google's consent screen (#175). Tests run from web/.
const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8')
const pages = {
  privacy: read('public', 'privacy.html'),
  terms: read('public', 'terms.html'),
}
const basemap = read('src', 'basemap.ts')

const text = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

function isGreen(hex: string): boolean {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return g > r + 24 && g > b + 24
}

describe.each(Object.entries(pages))('%s page (#175)', (name, html) => {
  it('is a complete English page with the tab icon', () => {
    expect(html).toMatch(/^<!doctype html>/i)
    expect(html).toContain('<html lang="en">')
    expect(html).toMatch(/<title>[^<]+ · Land Check<\/title>/)
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />')
  })

  it('loads nothing from other sites and runs no script', () => {
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/@import|url\(/)
    const loaded = [...html.matchAll(/<(?:img|link|iframe|source)\b[^>]*\s(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    expect(loaded.length).toBeGreaterThan(0)
    expect(loaded.filter((url) => !url.startsWith('/'))).toEqual([])
  })

  it('has no green, because green reads as safe', () => {
    const colors = [...html.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => m[1])
    expect(colors.length).toBeGreaterThan(3)
    expect(colors.filter(isGreen)).toEqual([])
  })

  it('never calls an area safe', () => {
    const uses = [...text(html).matchAll(/[^.]*\bsafe\b[^.]*/gi)].map((m) => m[0].trim())
    expect(uses.filter((sentence) => !/never means|does not mean/.test(sentence))).toEqual([])
  })

  it('links the other page, the app and the contact address', () => {
    const other = name === 'privacy' ? '/terms.html' : '/privacy.html'
    expect(html).toContain(`href="${other}"`)
    expect(html).toContain('href="/"')
    expect(html).toContain('href="mailto:raul.radulescu00@e-uvt.ro"')
  })
})

describe('privacy and terms pages together (#175)', () => {
  it('carry the same date', () => {
    const date = (html: string) => html.match(/Last updated: ([^<]+)</)?.[1]
    expect(date(pages.privacy)).toBeTruthy()
    expect(date(pages.terms)).toBe(date(pages.privacy))
  })

  it('name every outside service the browser or the API contacts', () => {
    const tiles = basemap.match(/tiles:\s*\['https:\/\/([^/]+)\//)
    expect(tiles).not.toBeNull()
    const privacy = text(pages.privacy)
    expect(privacy).toContain(tiles![1])
    expect(privacy).toContain('OpenCage')
    expect(privacy).toContain('no_record=1')
    expect(privacy).toContain('Google')
  })

  it('give the same limits as the app disclaimer', () => {
    const limits = DISCLAIMER.match(/It is (not an engineering survey, legal determination or underwriting decision)/)
    expect(limits).not.toBeNull()
    expect(text(pages.terms)).toContain(limits![1])
  })
})
