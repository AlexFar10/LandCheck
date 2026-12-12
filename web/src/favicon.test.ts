/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Read from disk: the favicon is a static file, and tests run from web/.
const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8')
const favicon = read('public', 'favicon.svg')
const logoMark = read('src', 'components', 'LogoMark.tsx')
const indexHtml = read('index.html')
const css = read('src', 'index.css')

const pathData = (svg: string) => [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1])
const rects = (svg: string) =>
  [...svg.matchAll(/<rect\s[^>]*?x="([\d.]+)"\s+y="([\d.]+)"\s+width="([\d.]+)"\s+height="([\d.]+)"/g)].map((m) =>
    m.slice(1, 5).join(','),
  )
const fills = (svg: string) => [...svg.matchAll(/fill="(#[0-9a-f]{3,6})"/gi)].map((m) => m[1].toLowerCase())

function isGreen(hex: string): boolean {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return g > r + 24 && g > b + 24
}

describe('favicon (#173)', () => {
  it('is the file index.html links as the tab icon', () => {
    expect(indexHtml).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />')
  })

  it('draws the same grid and selected cell as LogoMark', () => {
    expect(pathData(favicon)).toEqual(pathData(logoMark))
    expect(pathData(favicon)).toHaveLength(1)
    // The rounded square, then the selected cell's fill and its outline.
    expect(rects(favicon)).toEqual(rects(logoMark))
    expect(rects(favicon)).toEqual(['0.5,0.5,25,25', '13,9.5,3.5,3.5', '13,9.5,3.5,3.5'])
    expect(favicon).toContain('rx="6"')
  })

  it('fills the square with the --primary colour, because a favicon cannot read CSS variables', () => {
    const primary = css.match(/:root\s*\{[^}]*--primary:\s*(#[0-9a-f]{6})/i)
    expect(primary).not.toBeNull()
    expect(logoMark).toContain('fill="var(--primary)"')
    expect(fills(favicon)[0]).toBe(primary![1].toLowerCase())
  })

  it('uses the selected cell colour from LogoMark, no green and nothing left of the Vite icon', () => {
    const cell = fills(logoMark).find((hex) => hex !== '#fff')
    expect(cell).toBe('#1d4ed8')
    expect(fills(favicon)).toContain(cell)
    const sixDigit = fills(favicon).filter((hex) => hex.length === 7)
    expect(sixDigit.map((hex) => hex.slice(1)).filter(isGreen)).toEqual([])
    expect(favicon).not.toMatch(/863bff|7e14ff|47bfff|<filter|<mask/i)
  })
})
