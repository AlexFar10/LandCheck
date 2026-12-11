import { describe, expect, it } from 'vitest'
import { CARD_WIDTH, EDGE, GAP, placeCard } from './tourLayout'

const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const card = { height: 200 }

describe('placeCard (#137)', () => {
  it('centres the card when the step points at nothing', () => {
    expect(placeCard(null, card, DESKTOP)).toEqual({ top: 350, left: 550, width: CARD_WIDTH })
  })

  it('puts the card beside a tall panel, on the side with room', () => {
    const layers = { top: 56, left: 0, width: 320, height: 800 }
    expect(placeCard(layers, card, DESKTOP)).toEqual({ top: 56, left: 320 + GAP, width: CARD_WIDTH })
    const evidence = { top: 56, left: 1080, width: 360, height: 800 }
    expect(placeCard(evidence, card, DESKTOP).left).toBe(1080 - GAP - CARD_WIDTH)
  })

  it('puts the card above a strip at the bottom, inside the screen', () => {
    const footer = { top: 850, left: 0, width: 1440, height: 50 }
    const placed = placeCard(footer, card, DESKTOP)
    expect(placed.top).toBe(850 - GAP - 200)
    expect(placed.left + placed.width).toBeLessThanOrEqual(1440 - EDGE)
  })

  it('puts the card inside a target that fills the screen', () => {
    const map = { top: 56, left: 320, width: 760, height: 794 }
    const placed = placeCard(map, card, DESKTOP)
    expect(placed.left).toBeGreaterThan(320)
    expect(placed.left + placed.width).toBeLessThan(1080)
  })

  it('docks the card across a phone screen, away from the target', () => {
    const sheet = { top: 500, left: 0, width: 390, height: 344 }
    expect(placeCard(sheet, card, PHONE)).toEqual({ top: EDGE, left: EDGE, width: 390 - 2 * EDGE })
    const header = { top: 0, left: 0, width: 390, height: 100 }
    expect(placeCard(header, card, PHONE).top).toBe(844 - 200 - EDGE)
  })
})
