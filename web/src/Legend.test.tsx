import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COVERAGE_LEGEND } from './copy'
import { CoverageLegend, LayerLegend, MapLegend } from './Legend'
import { LayerPanel } from './LayerPanel'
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

// The layer panel shows each switched-on layer's legend in its card.
const panel = (shown: Layer[], visible: Record<string, boolean>, unclassified = {}) => (
  <LayerPanel
    health={null}
    layers={shown}
    error={null}
    visible={visible}
    unclassified={unclassified}
    onToggle={() => {}}
  />
)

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
    const { rerender } = render(<LayerLegend layer={ground} dash={null} />)
    expect(screen.queryByText('Not classified')).not.toBeInTheDocument()
    rerender(<LayerLegend layer={ground} dash={null} unclassified />)
    expect(screen.getByText('Not classified')).toBeInTheDocument()
    rerender(<LayerLegend layer={ground} dash={null} unclassified={false} />)
    expect(screen.queryByText('Not classified')).not.toBeInTheDocument()
  })

  it('shows a legend only in the cards of switched-on layers, with a text label for each colour', () => {
    render(panel(layers, { del: true }))
    expect(screen.getByRole('list', { name: `Legend: ${delineation.title}` })).toHaveTextContent(
      'Mapped as flooded',
    )
    expect(screen.queryByRole('list', { name: `Legend: ${monitoring.title}` })).toBeNull()
    expect(screen.getAllByText('Mapped as flooded')).toHaveLength(1)
    expect(screen.getByText(COVERAGE_LEGEND)).toBeInTheDocument()
  })

  it('follows the layer checkboxes', () => {
    const { rerender } = render(panel(layers, { del: true }))
    rerender(panel(layers, { del: true, monit: true }))
    expect(screen.getAllByText('Mapped as flooded')).toHaveLength(2)

    rerender(panel(layers, { del: false, monit: true }))
    expect(screen.queryByRole('list', { name: `Legend: ${delineation.title}` })).toBeNull()
    expect(screen.getByRole('list', { name: `Legend: ${monitoring.title}` })).toBeInTheDocument()
  })

  it('draws two layers of the same colour with different outlines', () => {
    render(panel(layers, { del: true, monit: true }))
    const rects = document.querySelectorAll('.legend rect')
    expect(rects).toHaveLength(2)
    expect(rects[0].getAttribute('fill')).toBe(rects[1].getAttribute('fill'))
    expect(rects[0].getAttribute('stroke-dasharray')).not.toBe(
      rects[1].getAttribute('stroke-dasharray'),
    )
  })

  it('shows no coverage line while no layer is switched on', () => {
    render(panel(layers, {}))
    expect(document.querySelectorAll('.legend')).toHaveLength(0)
    expect(screen.queryByText(COVERAGE_LEGEND)).not.toBeInTheDocument()
  })

  it('says that outside the coverage line is not safe', () => {
    render(<CoverageLegend />)
    expect(screen.getByText(COVERAGE_LEGEND)).toBeInTheDocument()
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
    render(<LayerLegend layer={ground} dash={null} />)
    const items = screen.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(
      expect.arrayContaining(ground.legend.map((entry) => expect.stringContaining(entry.label))),
    )
    const text = screen.getByRole('list').textContent ?? ''
    expect(text).not.toMatch(/low risk|safe/i)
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
    render(<LayerLegend layer={s1} dash={null} />)
    expect(screen.getByText('Water mapped in the cell')).toBeInTheDocument()
    expect(screen.getByText('In the scene, no water mapped')).toBeInTheDocument()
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
    render(panel([cells, delineation], { cells: true, del: true }))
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
        classes: [{ label: 'Water mapped', legend_label: 'Water mapped in the cell' }],
      },
    }
    render(panel([s1, delineation], { s1: true, del: true }, { s1: true }))
    expect(
      screen.getAllByText('Drawn from the 10 m source pixels. A click selects the grid cell.'),
    ).toHaveLength(1)
    // The raster draws no grey, so the legend does not name it.
    expect(screen.queryByText('Not classified')).toBeNull()
  })
})

describe('legend swatch of a modelled hazard zone', () => {
  it('shows the hatch, and a solid fill for an observed flood', () => {
    const zone: Layer = {
      ...base,
      id: 'anar',
      title: 'Official flood-hazard zone, 1% probability (ANAR, cycle II)',
      default_visible: false,
      hazard_type: 'flood_hazard_zone',
      method_version: 'anar-ingest-0.1',
      legend: [{ label: 'Modelled 1% flood zone (ANAR)', color: '#1d4ed8' }],
    }
    const { container, rerender } = render(<LayerLegend layer={zone} dash={null} />)
    expect(container.querySelector('pattern')).not.toBeNull()
    const id = container.querySelector('pattern')?.id
    expect(container.querySelector('rect')?.getAttribute('fill')).toBe(`url(#${id})`)
    expect(container.querySelector('rect')?.getAttribute('stroke')).toBe('#1d4ed8') // outlined
    rerender(<LayerLegend layer={delineation} dash={null} />)
    expect(container.querySelector('pattern')).toBeNull()
  })
})

it('gives each hatched swatch its own pattern id, so the printed report does not use the sidebar\'s', () => {
  // A shared id resolves to the first pattern in the document, which is in the sidebar and is not
  // painted in print (review of #143).
  const zone: Layer = {
    ...base,
    id: 'anar',
    title: 'ANAR',
    default_visible: false,
    hazard_type: 'flood_hazard_zone',
    method_version: 'anar-ingest-0.1',
  }
  const { container } = render(
    <>
      <LayerLegend layer={zone} dash={null} />
      <LayerLegend layer={zone} dash={null} />
    </>,
  )
  const ids = [...container.querySelectorAll('pattern')].map((p) => p.id)
  expect(ids).toHaveLength(2)
  expect(ids[0]).not.toBe('')
  expect(new Set(ids).size).toBe(2)
  for (const rect of container.querySelectorAll('rect')) {
    expect(ids).toContain(rect.getAttribute('fill')?.replace(/^url\(#|\)$/g, ''))
  }
})

describe('legend on the map while the layers card is folded (#147 review)', () => {
  it('lists only the switched-on layers, with their legends and the coverage line once', () => {
    render(<MapLegend layers={layers} visible={{ del: true }} />)
    const legend = screen.getByRole('region', { name: 'Map legend' })
    expect(legend).toHaveTextContent(delineation.title)
    expect(screen.getByRole('list', { name: `Legend: ${delineation.title}` })).toHaveTextContent(
      'Mapped as flooded',
    )
    expect(legend).not.toHaveTextContent(monitoring.title)
    expect(screen.getAllByText(COVERAGE_LEGEND)).toHaveLength(1)
  })

  it('says a failed layer could not be loaded instead of naming colours it does not draw', () => {
    render(<MapLegend layers={layers} visible={{ del: true, monit: true }} failed={{ monit: true }} />)
    expect(screen.getByRole('list', { name: `Legend: ${delineation.title}` })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: `Legend: ${monitoring.title}` })).toBeNull()
    expect(screen.getByText('This layer could not be loaded.')).toBeInTheDocument()
  })

  it('shows nothing while no layer is on', () => {
    const { container } = render(<MapLegend layers={layers} visible={{}} />)
    expect(container).toBeEmptyDOMElement()
  })
})
