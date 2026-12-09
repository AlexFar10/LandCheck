import { describe, expect, it } from 'vitest'
import type { Geometry } from 'geojson'
import { bboxOf, covers } from './geo'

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
describe('covers', () => {
  const square: Geometry = {
    type: 'Polygon',
    coordinates: [
      [[27, 45], [28, 45], [28, 46], [27, 46], [27, 45]],
      [[27.4, 45.4], [27.6, 45.4], [27.6, 45.6], [27.4, 45.6], [27.4, 45.4]],
    ],
  }

  it('says whether a coverage area holds a point, holes excluded', () => {
    expect(covers(square, 27.2, 45.2)).toBe(true)
    expect(covers(square, 27.5, 45.5)).toBe(false)
    expect(covers(square, 29, 45.5)).toBe(false)
  })

  it('handles several polygons and ignores shapes with no area', () => {
    const multi: Geometry = { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]], square.coordinates] }
    expect(covers(multi, 27.2, 45.2)).toBe(true)
    expect(covers({ type: 'Point', coordinates: [27.2, 45.2] }, 27.2, 45.2)).toBe(false)
  })
})
