import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EvidencePanel } from './EvidencePanel'
import { EMPTY_STATUS_NOTE } from './copy'
import type { CoverageStatus, Layer, ZoneDetail, ZonesResponse } from './types'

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

  it('keeps Copy link and Export PDF at the bottom, and says what they need first (#145)', () => {
    const { container, rerender } = render(<EvidencePanel evidence={{ status: 'idle' }} onRetry={noRetry} />)
    const bar = container.querySelector('[data-tour="evidence-actions"]')!
    expect(bar).toHaveTextContent('Select a place to copy its link or export a PDF.')
    rerender(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone() }}
        onRetry={noRetry}
        actions={<button type="button">Copy link</button>}
      />,
    )
    expect(within(bar as HTMLElement).getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    expect(bar).not.toHaveTextContent('Select a place')
    // The bar comes after the evidence, at the bottom of the panel.
    expect(bar).toBe(screen.getByRole('complementary', { name: 'Evidence' }).lastElementChild)
  })

  it('draws each status as its own card: filled, outlined or dashed (#145)', () => {
    const card = (status: CoverageStatus) => {
      const { unmount } = render(
        <EvidencePanel evidence={{ status: 'loaded', zone: zone({ coverage_status: status }) }} onRetry={noRetry} />,
      )
      const eyebrow = screen.getByText('Flood', { selector: 'p' })
      const classes = eyebrow.parentElement!.className
      unmount()
      return classes
    }
    expect(card('observed')).toContain('bg-muted')
    expect(card('not_observed')).toMatch(/(^| )border( |$)/)
    expect(card('not_observed')).not.toContain('border-dashed')
    expect(card('no_coverage')).toContain('border-dashed')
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

  it('names the layer, its sensor and its state when the layer is known', () => {
    const known = {
      id: 'sample_flood_history_v0',
      title: 'Flood extent (test)',
      sensor: 'PAZ',
    } as Layer
    render(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone({ sample: false }) }}
        layers={[known]}
        onRetry={noRetry}
      />,
    )
    // One title: the layer's, under its module's name.
    expect(screen.getByText('Flood')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Flood extent (test)' })).toBeInTheDocument()
    expect(screen.getByText('PAZ')).toBeInTheDocument()
    // The status badge. The observed date is in the sentence, not in a separate row.
    expect(screen.getAllByText('Observed')).toHaveLength(1)
    expect(screen.getByText('Land Check analysis')).toBeInTheDocument()
  })

  it('copies the citation', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    render(<EvidencePanel evidence={{ status: 'loaded', zone: zone() }} onRetry={noRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Citation and technical details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Copy citation' }))
    expect(writeText).toHaveBeenCalledWith('Sample fixture')
    expect(await screen.findByRole('button', { name: 'Citation copied' })).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('says under the place lists that empty statuses do not mean safe (#130 review)', () => {
    const flood = { id: 'f1', title: 'Flood A', hazard_type: 'flood_history' } as Layer
    const response = {
      type: 'FeatureCollection',
      coverage: [{ layer_id: 'f1', status: 'full' }],
      features: [],
    } as unknown as ZonesResponse
    // Every layer is off, so the rows show only their badges.
    const { unmount } = render(
      <EvidencePanel
        evidence={{ status: 'point', response }}
        layers={[flood]}
        visible={{}}
        onRetry={noRetry}
      />,
    )
    // The rows are folded into a tally, which shows only badges.
    expect(screen.getByRole('button', { name: '1 more flood layer' }).parentElement).toHaveTextContent('Not observed1')
    expect(screen.getByText(EMPTY_STATUS_NOTE)).toBeInTheDocument()
    unmount()

    // The same note under "Other layers at this place".
    render(
      <EvidencePanel
        evidence={{ status: 'loaded', zone: zone() }}
        layers={[flood]}
        visible={{}}
        around={{ status: 'loaded', response }}
        onRetry={noRetry}
      />,
    )
    expect(
      within(screen.getByRole('region', { name: 'Other layers at this place' })).getByText(EMPTY_STATUS_NOTE),
    ).toBeInTheDocument()
  })

  it('shows the clicked place and every module for a place without a zone', () => {
    const response = { type: 'FeatureCollection', coverage: [], features: [] } as unknown as ZonesResponse
    render(
      <EvidencePanel
        evidence={{ status: 'point', response }}
        place={{ lng: 27.655, lat: 45.505 }}
        onRetry={noRetry}
      />,
    )
    expect(screen.getByText('45.5050° N, 27.6550° E')).toBeInTheDocument()
    for (const module of ['Flood', 'Ground stability', 'Land use'])
      expect(screen.getByRole('region', { name: module })).toHaveTextContent('Not assessed')
  })
})
