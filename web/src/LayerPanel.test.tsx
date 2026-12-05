import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LayerPanel } from './LayerPanel'
import type { Health, Layer } from './types'

const health: Health = {
  status: 'ok',
  version: '0.1.0',
  git_commit: 'abc',
  dataset_id: 'sample-fixture',
  dataset_version: 'fixture-0',
  sample: true,
}

const layer: Layer = {
  id: 'sample_flood_history_v0',
  title: 'SAMPLE DATA: flood extent placeholder (not real)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Land Check sample fixture (not real data)',
  source_url: 'https://example.org/fixture',
  attribution: 'Sample fixture',
  meaning: 'Placeholder polygons.',
  limitations: ['Sample data.'],
  legend: [{ label: 'Sample polygon', color: '#9333EA' }],
  feature_count: 2,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'fixture-0',
  dataset_version: 'fixture-0',
  sample: true,
  tiles: {
    url: '/api/v1/tiles/sample_flood_history_v0/{z}/{x}/{y}.mvt',
    source_layer: 'sample_flood_history_v0',
    minzoom: 8,
    maxzoom: 14,
  },
  grid_id: null,
}

// Toggle props for tests that are not about toggling.
const noToggle = { visible: {}, onToggle: () => {} }

describe('LayerPanel', () => {
  it('lists layers from the API with date and source link', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByText(layer.title)).toBeInTheDocument()
    expect(screen.getByText('2000-01-01')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: layer.source_name })).toHaveAttribute(
      'href',
      layer.source_url,
    )
  })

  it('labels sample data clearly', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByRole('status')).toHaveTextContent('SAMPLE DATA')
    expect(screen.getByText('Sample')).toBeInTheDocument()
  })

  it('has no sample banner for a real dataset', () => {
    const real = { ...layer, sample: false, title: 'Flood extent' }
    render(
      <LayerPanel
        health={{ ...health, sample: false }}
        layers={[real]}
        error={null}
        {...noToggle}
      />,
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders null as "Not available", never 0', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByText('Not available')).toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('shows API errors instead of an empty list', () => {
    render(
      <LayerPanel
        health={null}
        layers={null}
        error="The dataset is not available."
        {...noToggle}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('The dataset is not available.')
    expect(screen.queryByText('Loading layers…')).not.toBeInTheDocument()
  })

  it('says whether each layer is the CEMS reference or our own analysis', () => {
    const cems = { ...layer, id: 'cems', title: 'CEMS', sample: false, method_version: 'cems-ingest-0.1' }
    const ours = { ...layer, id: 'ours', title: 'Ours', sample: false, method_version: 'egms-cells-0.1' }
    render(<LayerPanel health={null} layers={[cems, ours, layer]} error={null} {...noToggle} />)
    const [cemsItem, oursItem, sampleItem] = screen.getAllByRole('listitem').filter((li) =>
      li.querySelector('[role="checkbox"]'),
    )
    expect(cemsItem).toHaveTextContent('CEMS reference')
    expect(oursItem).toHaveTextContent('Land Check analysis')
    // Sample data is labelled as sample, never as a result of either kind.
    expect(sampleItem).toHaveTextContent('Sample')
    expect(sampleItem).not.toHaveTextContent(/CEMS reference|Land Check analysis/)
  })

  it('toggles a layer with its checkbox', () => {
    const onToggle = vi.fn()
    render(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        onToggle={onToggle}
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: layer.title })
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(onToggle).toHaveBeenCalledWith(layer.id, false)
  })

  it('groups layers by module and says which modules are not assessed', () => {
    render(<LayerPanel health={null} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByRole('heading', { name: 'Flood' })).toBeInTheDocument()
    for (const module of ['Ground stability', 'Land use']) {
      const row = screen.getByRole('heading', { name: module }).parentElement!
      expect(row).toHaveTextContent('Not assessed')
    }
  })

  it('opens the meaning and limitations of default layers and lets the others be opened', () => {
    const hidden = { ...layer, id: 'hidden', title: 'Hidden layer', default_visible: false, meaning: 'Hidden meaning.' }
    render(<LayerPanel health={null} layers={[layer, hidden]} error={null} {...noToggle} />)
    const [open, closed] = screen.getAllByRole('button', { name: 'Meaning and limitations' })
    expect(open).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(layer.meaning)).toBeVisible()
    expect(closed).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Hidden meaning.')).not.toBeVisible()
    fireEvent.click(closed)
    expect(screen.getByText('Hidden meaning.')).toBeVisible()
  })

  it('says when a visible layer is still loading its map data', () => {
    const { rerender } = render(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        loading={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.getByText('Loading map data…')).toBeInTheDocument()

    // Not for a hidden layer, and never alongside a failure.
    rerender(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{}}
        loading={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.queryByText('Loading map data…')).not.toBeInTheDocument()
    rerender(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        loading={{ [layer.id]: true }}
        failed={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.queryByText('Loading map data…')).not.toBeInTheDocument()
    expect(screen.getByText('This layer could not be loaded.')).toBeInTheDocument()
  })

  it('shows a grid layer swatch as a fill without an outline, and a polygon layer with one', () => {
    const cells: Layer = { ...layer, id: 'cells', title: 'Cells', grid_id: 'galati-utm35n-200m-v1' }
    render(<LayerPanel health={health} layers={[layer, cells]} error={null} {...noToggle} />)
    expect(screen.getByTitle('Fill on the map').querySelector('rect')?.getAttribute('stroke')).toBe(
      'none',
    )
    expect(
      screen.getByTitle('Outline on the map').querySelector('rect')?.getAttribute('stroke'),
    ).not.toBe('none')
  })
})
