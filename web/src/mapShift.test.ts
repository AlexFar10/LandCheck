import { describe, expect, it } from 'vitest'
import { steadyPan } from './mapShift'

describe('steadyPan: the map keeps still when the evidence panel opens or closes (#153)', () => {
  // The map's box at 1280 x 665: the whole width over the disclaimer, then beside the panel.
  const closed = { left: 220, top: 0, width: 1060, height: 627 }
  const open = { left: 580, top: 0, width: 700, height: 665 }

  it('pans by the move of the centre, and back when the panel closes', () => {
    // MapLibre keeps the centre: it moves 180 px right and 19 px down, so the map pans as much.
    expect(steadyPan(closed, open)).toEqual([180, 19])
    expect(steadyPan(open, closed)).toEqual([-180, -19])
  })

  it('leaves a window resize and the phone sheet to MapLibre', () => {
    expect(steadyPan(closed, { ...closed, width: 900 })).toBeNull()
    expect(steadyPan(closed, { ...closed, height: 400 })).toBeNull()
  })

  it('ignores a move of less than a pixel', () => {
    expect(steadyPan(closed, { ...closed, left: 220.4 })).toBeNull()
  })
})
