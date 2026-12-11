import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SourcesContent } from './Methodology'
import type { Layer } from './types'

const layer: Layer = {
  id: 'test_layer',
  title: 'Test layer (not real)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Test source (not real)',
  source_url: 'https://example.org/source',
  attribution: 'Test citation (not real)',
  meaning: 'Test meaning.',
  limitations: ['Test limitation.'],
  legend: [],
  feature_count: 0,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'test-0',
  dataset_version: 'v0',
  sample: true,
  tiles: {
    url: '/api/v1/tiles/test_layer/{z}/{x}/{y}.mvt',
    source_layer: 'test_layer',
    minzoom: 8,
    maxzoom: 14,
  },
  grid_id: null,
}

describe('SourcesContent', () => {
  it('shows the source, date, method, limitations and citation of each layer', () => {
    render(<SourcesContent layers={[layer]} />)
    const section = screen.getByRole('region', { name: layer.title })
    for (const text of ['2000-01-01', 'Not available', 'test-0 · dataset v0', layer.attribution, layer.meaning, 'Test limitation.', 'Sample'])
      expect(section).toHaveTextContent(text)
    expect(within(section).getByRole('link', { name: layer.source_name })).toHaveAttribute('href', layer.source_url)
  })

  it('describes the CEMS preparation only when a CEMS layer is served', () => {
    const { rerender } = render(<SourcesContent layers={[layer]} />)
    expect(screen.queryByText(/Copernicus EMS layers are prepared/)).not.toBeInTheDocument()
    rerender(<SourcesContent layers={[{ ...layer, method_version: 'cems-ingest-0.1' }]} />)
    expect(screen.getByText(/Copernicus EMS layers are prepared/)).toBeInTheDocument()
  })

  it('never calls an area safe', () => {
    const { container } = render(<SourcesContent layers={[layer]} />)
    const text = container.textContent ?? ''
    expect(text.match(/safe/g)).toHaveLength(2)
    expect(text.match(/does not mean the area is safe/g)).toHaveLength(2)
    expect(text).not.toMatch(/low risk/i)
  })

  it('explains the words for a modelled zone only when such a layer is served (#161)', () => {
    const { rerender } = render(<SourcesContent layers={[layer]} />)
    expect(screen.queryByText('In modelled zone')).not.toBeInTheDocument()
    const guide = () => screen.getByText('Not assessed').closest('dl')!
    expect(guide()).toHaveClass('grid-cols-[112px_minmax(0,1fr)]')
    rerender(<SourcesContent layers={[{ ...layer, hazard_type: 'flood_hazard_zone' }]} />)
    expect(screen.getByText('In modelled zone')).toBeInTheDocument()
    expect(screen.getByText('Outside modelled zone')).toBeInTheDocument()
    expect(screen.getByText(/It is a model, not an observation/)).toBeInTheDocument()
    expect(screen.getByText(/as ANAR does, a place outside them shows No data\./)).toBeInTheDocument()
    // The two longer badges get a column as wide as they are, so they never run into the text.
    expect(guide()).toHaveClass('grid-cols-[max-content_minmax(0,1fr)]')
  })
})
