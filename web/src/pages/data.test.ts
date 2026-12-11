import { describe, expect, it } from 'vitest'
import { cellsOf, formatHa, formatMeasure, isGrid, joinFigures, vegetationSeries } from './data'
import { floodGrid, floodMapped, layers, summary, veg2023, veg2024 } from './fixture'

describe('page figures (#146)', () => {
  it('joins each layer to its figures, and leaves out a layer the summary does not cover', () => {
    const extra = { ...floodMapped, id: 'not_in_summary' }
    const figures = joinFigures([...layers, extra], summary)
    expect(figures.map((f) => f.layer.id)).toEqual(layers.map((l) => l.id))
    expect(figures.every((f) => f.summary.layer_id === f.layer.id)).toBe(true)
  })

  it('treats a grid layer as cells, never as an area', () => {
    expect(isGrid(floodGrid)).toBe(true)
    expect(isGrid(floodMapped)).toBe(false)
    expect(cellsOf(598, 15119)).toBe('598 of 15,119 cells')
  })

  it('formats hectares and measured values as the API gives them', () => {
    expect(formatHa(1078.6)).toBe('1,078.6 ha')
    expect(formatHa(12)).toBe('12.0 ha')
    expect(formatMeasure(-0.85, 'mm/year')).toBe('-0.85 mm/year')
    expect(formatMeasure(0.3415, 'NDVI')).toBe('0.342 NDVI')
  })

  it('finds the summer vegetation series, oldest year first', () => {
    const series = vegetationSeries([veg2024, floodMapped, veg2023])
    expect(series?.layers.map((l) => l.id)).toEqual(['veg_2023', 'veg_2024'])
    expect(series?.years).toEqual(['2023', '2024'])
    expect(vegetationSeries([floodMapped])).toBeNull()
  })
})
