import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DISCLAIMER } from './copy'

// MapLibre needs WebGL, which jsdom lacks. This stand-in only offers a way to select a zone.
vi.mock('./MapView', () => ({
  MapView: ({ onSelect }: { onSelect: (zoneId: string | null) => void }) => (
    <div data-testid="map">
      <button type="button" onClick={() => onSelect('sample_flood_history_v0-0001')}>
        Select test zone
      </button>
    </div>
  ),
}))

const layersBody = {
  layers: [
    {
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
      legend: [],
      feature_count: 2,
      coverage: { type: 'Polygon', coordinates: [[[27.72, 45.58], [27.88, 45.58], [27.88, 45.68], [27.72, 45.58]]] },      
      method_version: 'fixture-0',
      dataset_version: 'fixture-0',
      sample: true,
    },
  ],
}

const zoneBody = {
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
  },
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('loads layers from GET /api/v1/layers and labels them as sample data', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/api/v1/layers')) return json(layersBody)
      if (url.includes('/api/v1/zones?')) return json({ type: 'FeatureCollection', coverage: [], features: [] })
      return json({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(await screen.findByText(layersBody.layers[0].title)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('SAMPLE DATA')
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain('/api/v1/layers')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a clear error when the API is not reachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Cannot reach the Land Check API.*Check that the API is running/,
    )
    expect(screen.queryByText('Loading layers…')).not.toBeInTheDocument()
    expect(screen.getByTestId('map')).toBeInTheDocument()
    // The disclaimer does not depend on the API (FR-21).
    expect(screen.getByRole('contentinfo')).toHaveTextContent(DISCLAIMER)
  })

  it('shows the evidence of a zone selected on the map', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/api/v1/layers')) return json(layersBody)
        if (url.includes('/api/v1/zones?'))
          return json({ type: 'FeatureCollection', coverage: [], features: [] })
        if (url.endsWith('/api/v1/zones/sample_flood_history_v0-0001')) return json(zoneBody)
        return json({}, 404)
      }),
    )

    render(<App />)
    expect(screen.getByText('Select a mapped area to see its evidence.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Select test zone' }))

    expect(await screen.findByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
  })

  it('keeps the evidence when the selected zone is clicked again', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/api/v1/layers')) return json(layersBody)
      if (url.includes('/api/v1/zones?'))
        return json({ type: 'FeatureCollection', coverage: [], features: [] })
      if (url.endsWith('/api/v1/zones/sample_flood_history_v0-0001')) return json(zoneBody)
      return json({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)
    const zoneButton = screen.getByRole('button', { name: 'Select test zone' })

    fireEvent.click(zoneButton)
    expect(await screen.findByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()

    fireEvent.click(zoneButton)

    expect(screen.getByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
    expect(screen.queryByText(/Loading evidence/)).not.toBeInTheDocument()
    const zoneCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith('/api/v1/zones/sample_flood_history_v0-0001'),
    )
    expect(zoneCalls).toHaveLength(1)
  })

  it('asks for the evidence once however often Try again is clicked', async () => {
    let fail = true
    let zoneCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/api/v1/layers')) return json(layersBody)
        if (url.includes('/api/v1/zones?'))
          return json({ type: 'FeatureCollection', coverage: [], features: [] })
        if (!url.includes('/api/v1/zones/')) return json({}, 404)
        zoneCalls += 1
        return fail ? json({}, 500) : json(zoneBody)
      }),
    )

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Select test zone' }))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(zoneCalls).toBe(1)

    fail = false
    fireEvent.click(retry)
    fireEvent.click(retry)

    expect(await screen.findByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
    expect(zoneCalls).toBe(2)
  })

  it('keeps the selection when its layer is switched on again, and clears it when it is hidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/api/v1/layers')) return json(layersBody)
        if (url.includes('/api/v1/zones?'))
          return json({ type: 'FeatureCollection', coverage: [], features: [zoneBody] })
        return json(zoneBody)
      }),
    )

    render(<App />)
    const box = await screen.findByRole('checkbox')
    expect(box).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Select test zone' }))
    expect(await screen.findByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()

    fireEvent.click(box)
    expect(box).not.toBeChecked()
    expect(screen.getByText('Select a mapped area to see its evidence.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Select test zone' }))
    expect(await screen.findByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
    fireEvent.click(box)
    expect(box).toBeChecked()
    expect(screen.getByText('Flooding observed on 2000-01-01.')).toBeInTheDocument()
  })
})
