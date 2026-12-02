import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EvidencePanel } from './EvidencePanel'
import type { CoverageStatus, ZoneDetail } from './types'

// A valid zone. Each test changes only the fields it is about.
function zone(overrides: Partial<ZoneDetail['properties']> = {}): ZoneDetail {
  return {
    type: 'Feature',
    id: 'sample_flood_history_v0-0001',
    geometry: { type: 'Polygon', coordinates: [] },
    properties: {
      layer_id: 'sample_flood_history_v0',
      hazard_type: 'flood_history',
      classification: null,
      measurement: null,
      unit: null,
      observation_date: '2000-01-01',
      source_name: 'Land Check sample fixture (not real data)',
      source_url: 'https://example.org/fixture',
      coverage_status: 'observed',
      method_version: 'fixture-0',
      dataset_version: 'fixture-0',
      sample: true,
      meaning: 'Placeholder polygons.',
      limitations: ['Sample data.'],
      attribution: 'Sample fixture',
      ...overrides,
    },
  }
}

const noRetry = () => {}

describe('EvidencePanel', () => {
  it('asks for a selection before anything is clicked', () => {
    render(<EvidencePanel evidence={{ status: 'idle' }} onRetry={noRetry} />)
    expect(screen.getByText('Select a mapped area to see its evidence.')).toBeInTheDocument()
  })

  it('shows a loading message', () => {
    render(<EvidencePanel evidence={{ status: 'loading' }} onRetry={noRetry} />)
    expect(screen.getByText('Loading evidence...')).toBeInTheDocument()
  })

  it('shows the observed message, the details and the sample label', () => {
    render(<EvidencePanel evidence={{ status: 'loaded', zone: zone() }} onRetry={noRetry} />)
    expect(screen.getByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
    expect(screen.getByText('Sample')).toBeInTheDocument()
    expect(screen.getByText(/SAMPLE DATA: this zone is invented/)).toBeInTheDocument()
    // Classification and measurement are null in the fixture.
    expect(screen.getAllByText('Not available')).toHaveLength(2)
  })

  it.each([
    ['not_observed', 'No flooding mapped in this acquisition. This does not mean the area is safe.'],
    ['no_coverage', 'No data for this area. This does not mean the area is safe.'],
    ['not_assessed', 'This layer has not been assessed here.'],
  ] as [CoverageStatus, string][])('shows the PRD message for %s', (status, message) => {
    render(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone({ coverage_status: status }) }}
        onRetry={noRetry}
      />,
    )
    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it('shows a measurement of 0 as 0, with its unit', () => {
    render(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone({ measurement: 0, unit: 'm' }) }}
        onRetry={noRetry}
      />,
    )
    expect(screen.getByText('0 m')).toBeInTheDocument()
  })

  it('has no sample label for real data', () => {
    render(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone({ sample: false }) }}
        onRetry={noRetry}
      />,
    )
    expect(screen.queryByText('Sample')).not.toBeInTheDocument()
    expect(screen.queryByText(/SAMPLE DATA/)).not.toBeInTheDocument()
  })

  it('shows the error and lets the user try again', () => {
    const onRetry = vi.fn()
    render(<EvidencePanel evidence={{ status: 'error' }} onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Evidence could not be loaded. Try again.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})