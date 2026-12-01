import { describe, expect, it } from 'vitest'
import { bboxOf } from './geo'

describe('bboxOf', () => {
  it('returns west, south, east, north of a polygon', () => {
    const polygon = {
      type: 'Polygon' as const,
      coordinates: [[[27.72, 45.58], [27.88, 45.58], [27.88, 45.68], [27.72, 45.58]]],
    }
    expect(bboxOf(polygon)).toEqual([27.72, 45.58, 27.88, 45.68])
  })

  it('covers every part of a multipolygon', () => {
    const multi = {
      type: 'MultiPolygon' as const,
      coordinates: [
        [[[0, 0], [1, 0], [1, 1], [0, 0]]],
        [[[5, 5], [6, 5], [6, 6], [5, 5]]],
      ],
    }
    expect(bboxOf(multi)).toEqual([0, 0, 6, 6])
  })
})