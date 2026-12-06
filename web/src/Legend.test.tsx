import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COVERAGE_LEGEND } from './copy'
import { Legend } from './Legend'
import type { Layer } from './types'

const base: Omit<Layer, 'id' | 'title' | 'default_visible'> = {
  hazard_type: 'flood_history',
  observation_date: '2024-09-15',
  sensor: 'PAZ',
  source_name: 'Copernicus EMS Rapid Mapping EMSR758',
  source_url: 'https://mapping.emergency.copernicus.eu/activations/EMSR758',
  attribution: 'Copernicus Emergency Management Service',
  meaning: '',
  limitations: [],
  legend: [{ label: 'Mapped as flooded', color: '#1d4ed8' }],
  feature_count: 1,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'cems-ingest-0.1',
  dataset_version: 'v1',
  sample: false,
  tiles: { url: '/api/v1/tiles/x/{z}/{x}/{y}.mvt', source_layer: 'x', minzoom: 8, maxzoom: 14 },
  grid_id: null,
}

const delineation: Layer = {
  ...base,
  id: 'del',
  title: 'Flood extent, delineation (15 Sep 2024)',
  default_visible: true,
}
const monitoring: Layer = {
  ...base,
  id: 'monit',
  title: 'Flood extent, monitoring 1 (17 Sep 2024)',
  default_visible: false,
}
const layers = [delineation, monitoring]

describe('Legend', () => {
  it('names the grey only once the map reports an unclassified zone of the layer', () => {
    const ground: Layer = {
      ...base,
      id: 'ground',
      title: 'Ground movement',
      default_visible: true,
      legend: [
        { label: 'Sinking', color: '#b35806' },
        { label: 'Rising', color: '#542788' },
      ],
    }
    const { rerender } = render(<Legend layers={[ground]} visible={{ ground: true }} />)
    expect(screen.queryByText('Not classified')).not.toBeInTheDocument()
    rerender(<Legend layers={[ground]} visible={{ ground: true }} unclassified={{ ground: true }} />)
    expect(screen.getByText('Not classified')).toBeInTheDocument()
    rerender(<Legend layers={[ground]} visible={{ ground: true }} unclassified={{ ground: false }} />)
    expect(screen.queryByText('Not classified')).not.toBeInTheDocument()
  })

  it('lists only the layers that are switched on, with a text label for each colour', () => {
    render(<Legend layers={layers} visible={{ del: true }} />)
    expect(screen.getByText(delineation.title)).toBeInTheDocument()
    expect(screen.queryByText(monitoring.title)).not.toBeInTheDocument()
    expect(screen.getByText('Mapped as flooded')).toBeInTheDocument()
    expect(screen.getByText(COVERAGE_LEGEND)).toBeInTheDocument()
  })

  it('follows the layer checkboxes', () => {
    const { rerender } = render(<Legend layers={layers} visible={{ del: true }} />)
    rerender(<Legend layers={layers} visible={{ del: true, monit: true }} />)
    expect(screen.getByText(monitoring.title)).toBeInTheDocument()
    expect(screen.getAllByText('Mapped as flooded')).toHaveLength(2)

    rerender(<Legend layers={layers} visible={{ del: false, monit: true }} />)
    expect(screen.queryByText(delineation.title)).not.toBeInTheDocument()
  })

  it('draws two layers of the same colour with different outlines', () => {
    render(<Legend layers={layers} visible={{ del: true, monit: true }} />)
    const rects = document.querySelectorAll('.legend rect')
    expect(rects).toHaveLength(2)
    expect(rects[0].getAttribute('fill')).toBe(rects[1].getAttribute('fill'))
    expect(rects[0].getAttribute('stroke-dasharray')).not.toBe(
      rects[1].getAttribute('stroke-dasharray'),
    )
  })

  it('asks to switch on a layer when none is visible', () => {
    render(<Legend layers={layers} visible={{}} />)
    expect(screen.getByText('Switch on a layer to see its legend.')).toBeInTheDocument()
    expect(screen.queryByText(COVERAGE_LEGEND)).not.toBeInTheDocument()
  })

  it('shows nothing before the layers have loaded', () => {
    const { container } = render(<Legend layers={[]} visible={{}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('labels grid classes and never calls a class safe or low risk', () => {
    const ground: Layer = {
      ...base,
      id: 'ground',
      title: 'Ground movement',
      default_visible: true,
      hazard_type: 'ground_stability',
      legend: [
        { label: 'Sinking (negative mm/year)', color: '#B2182B' },
        { label: 'Little vertical movement', color: '#F7F7F7' },
        { label: 'Rising (positive mm/year)', color: '#2166AC' },
      ],
    }
    render(<Legend layers={[ground]} visible={{ ground: true }} />)
    const items = within(screen.getByRole('group')).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(
      expect.arrayContaining(ground.legend.map((entry) => expect.stringContaining(entry.label))),
    )
    const text = screen.getByRole('group').textContent ?? ''
    expect(text).not.toMatch(/low risk/i)
    expect(text.replace(COVERAGE_LEGEND, '')).not.toMatch(/safe/i)
  })

  it('shows a not_observed entry faint and without an outline, as the map draws it', () => {
    const s1: Layer = {
      ...base,
      id: 's1',
      title: 'Flood extent, Land Check Sentinel-1',
      default_visible: true,
      legend: [
        { label: 'Water mapped in the cell', color: '#0e7490', coverage_status: 'observed' },
        { label: 'In the scene, no water mapped', color: '#64748b', coverage_status: 'not_observed' },
      ],
    }
    render(<Legend layers={[s1]} visible={{ s1: true }} />)
    const legend = screen.getByRole('group')
    expect(within(legend).getByText('Water mapped in the cell')).toBeInTheDocument()
    expect(within(legend).getByText('In the scene, no water mapped')).toBeInTheDocument()
    const [water, noWater] = document.querySelectorAll('.legend rect')
    expect(water.getAttribute('stroke')).toBe('#0e7490')
    expect(noWater.getAttribute('stroke')).toBe('none')
    expect(Number(noWater.getAttribute('fill-opacity'))).toBeLessThan(
      Number(water.getAttribute('fill-opacity')),
    )
  })

  it('shows grid layer entries as fills without an outline, as the map draws the cells', () => {
    const cells: Layer = {
      ...base,
      id: 'cells',
      title: 'Land use, 2018',
      default_visible: true,
      grid_id: 'galati-utm35n-200m-v1',
      legend: [{ label: 'Arable land', color: '#ca8a04' }],
    }
    render(<Legend layers={[cells, delineation]} visible={{ cells: true, del: true }} />)
    const [cell, polygon] = document.querySelectorAll('.legend rect')
    expect(cell.getAttribute('stroke')).toBe('none')
    expect(Number(cell.getAttribute('fill-opacity'))).toBeGreaterThan(
      Number(polygon.getAttribute('fill-opacity')),
    )
    // The CEMS polygons keep their outline.
    expect(polygon.getAttribute('stroke')).toBe(delineation.legend[0].color)
  })

  it('notes when a grid layer is drawn from its source pixels', () => {
    const s1: Layer = {
      ...base,
      id: 's1',
      title: 'Flood extent, Land Check Sentinel-1',
      default_visible: true,
      grid_id: 'galati-utm35n-200m-v1',
      raster: {
        url: '/api/v1/layers/s1/raster.png',
        resolution_m: 10,
        tiles: '/api/v1/tiles/s1/{z}/{x}/{y}.png',
      },
    }
    render(
      <Legend
        layers={[s1, delineation]}
        visible={{ s1: true, del: true }}
        unclassified={{ s1: true }}
      />,
    )
    expect(
      screen.getAllByText('Drawn from the 10 m source pixels. A click selects the grid cell.'),
    ).toHaveLength(1)
    // The raster draws no grey, so the legend does not name it.
    expect(screen.queryByText('Not classified')).toBeNull()
  })
})
