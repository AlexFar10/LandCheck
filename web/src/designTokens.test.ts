/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COVERAGE_COLOR, UNCLASSIFIED_COLOR } from './legendStyle'

// Read from disk, because Vitest does not load CSS into tests. Tests run from web/.
const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8')

const hexColors = (text: string) => [...text.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => m[1])

function isGreen(hex: string): boolean {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return g > r + 24 && g > b + 24
}

describe('design tokens (PRD 10.4 and 10.5)', () => {
  it('has no green, because green reads as safe', () => {
    const colors = [...hexColors(css), COVERAGE_COLOR.slice(1), UNCLASSIFIED_COLOR.slice(1)]
    expect(colors.length).toBeGreaterThan(10)
    expect(colors.filter(isGreen)).toEqual([])
  })

  it('ships its fonts with the app instead of loading them at runtime', () => {
    expect(css).toContain("@import '@fontsource/ibm-plex-sans")
    expect(css).not.toMatch(/fonts\.googleapis|https?:\/\//)
  })
})
