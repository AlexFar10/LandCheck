import { describe, expect, it } from 'vitest'
import { groupSeries, seriesId, shownIndex, type LayerSeries } from './series'
import type { Layer } from './types'

const layer = (id: string, title: string, hazard_type = 'land_use') => ({ id, title, hazard_type }) as Layer

describe('groupSeries', () => {
  it('groups the years of one product into one series, oldest first', () => {
    const items = groupSeries([
      layer('a', 'Ground movement, vertical (EGMS 2020-2025)', 'ground_stability'),
      layer('n19', 'Summer vegetation (NDVI), 2019'),
      layer('n18', 'Summer vegetation (NDVI), 2018'),
    ])
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ kind: 'layer', layer: { id: 'a' } })
    expect(items[1]).toMatchObject({ kind: 'series', title: 'Summer vegetation (NDVI)', years: ['2018', '2019'] })
    expect((items[1] as LayerSeries).layers.map((l) => l.id)).toEqual(['n18', 'n19'])
  })

  it('keeps a lone year, other hazards and titles without a year as single layers', () => {
    const items = groupSeries([
      layer('n18', 'Summer vegetation (NDVI), 2018'),
      layer('f', 'Summer vegetation (NDVI), 2019', 'flood_history'),
      layer('s', 'Flood extent, Land Check Sentinel-1 (14 Oct 2016)', 'flood_history'),
    ])
    expect(items.map((i) => i.kind)).toEqual(['layer', 'layer', 'layer'])
  })
})

describe('shownIndex', () => {
  const series = groupSeries([
    layer('n18', 'Summer vegetation (NDVI), 2018'),
    layer('n19', 'Summer vegetation (NDVI), 2019'),
    layer('n20', 'Summer vegetation (NDVI), 2020'),
  ])[0] as LayerSeries

  it('is the year on the map, else the latest', () => {
    expect(shownIndex(series, {})).toBe(2)
    expect(shownIndex(series, { n19: true })).toBe(1)
  })

  it('is the picked year while the series is off, and the year on the map while it is on', () => {
    const picked = { [seriesId(series)]: 'n18' }
    expect(shownIndex(series, {}, picked)).toBe(0)
    expect(shownIndex(series, { n19: true }, picked)).toBe(1)
    // A picked layer the series no longer has falls back to the latest.
    expect(shownIndex(series, {}, { [seriesId(series)]: 'gone' })).toBe(2)
  })
})
