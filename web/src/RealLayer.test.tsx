import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Zone } from './types'

// MapLibre needs WebGL, which jsdom lacks. This stand-in shows one button per zone
// of every visible layer, so a test can see which zones reach the map and click them.
vi.mock('./MapView', () => ({
  MapView: ({
    zones,
    visible,
    onSelect,
  }: {
    zones: Record<string, Zone[]>
    visible: Record<string, boolean>
    onSelect: (zoneId: string | null) => void
  }) => (
    <div data-testid="map">
      {Object.entries(zones)
        .filter(([layerId]) => visible[layerId])
        .flatMap(([, layerZones]) => layerZones)
        .map((zone) => (
          <button key={String(zone.id)} type="button" onClick={() => onSelect(String(zone.id))}>
            {`Select ${zone.id}`}
          </button>
        ))}
    </div>
  ),
}))

// Values copied from the API serving datasets/pilot-pechea/v1.
// Only the geometries are simplified; every other value is the real one.
const realLayer = {
  id: 'flood_emsr758_aoi03_del_v1',
  title: 'Flood extent, delineation (15 Sep 2024)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2024-09-15',
  sensor: 'PAZ',
  source_name: 'Copernicus EMS Rapid Mapping EMSR758',
  source_url: 'https://mapping.emergency.copernicus.eu/activations/EMSR758',
  attribution:
    'Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation. Contains modified Copernicus Service information [2024].',
  meaning:
    'Area mapped as flooded from satellite radar after the 13-14 September 2024 flood near Pechea, Galati. It shows where water was seen on the observation date.',
  limitations: [
    'Shows one moment only. Water may have been present earlier or later.',
    'Outside the satellite image footprint there is no information, which is not the same as safe.',
  ],
  legend: [{ label: 'Mapped as flooded', color: '#1d4ed8' }],
  feature_count: 131,
  coverage: {
    type: 'Polygon',
    coordinates: [
      [
        [27.615888, 45.460724],
        [27.867043, 45.460724],
        [27.867043, 45.738409],
        [27.615888, 45.738409],
        [27.615888, 45.460724],
      ],
    ],
  },
  method_version: 'cems-ingest-0.1',
  dataset_version: 'v1',
  sample: false,
}

const zoneId = 'flood_emsr758_aoi03_del_v1-0048cef5196b'

const zoneProperties = {
  layer_id: realLayer.id,
  hazard_type: 'flood_history',
  classification: 'Flooded area',
  measurement: null,
  unit: null,
  observation_date: '2024-09-15',
  source_name: realLayer.source_name,
  source_url: realLayer.source_url,
  coverage_status: 'observed',
  method_version: 'cems-ingest-0.1',
  dataset_version: 'v1',
  sample: false,
}

const square = {
  type: 'Polygon',
  coordinates: [[[27.7, 45.6], [27.71, 45.6], [27.71, 45.61], [27.7, 45.6]]],
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function serveRealData() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/health'))
      return json({
        status: 'ok',
        version: '0.1.0',
        git_commit: 'test',
        dataset_id: 'pilot-pechea',
        dataset_version: 'v1',
        sample: false,
      })
    if (url.endsWith('/api/v1/layers')) return json({ layers: [realLayer] })
    if (url.includes('/api/v1/zones?'))
      return json({
        type: 'FeatureCollection',
        coverage: [{ layer_id: realLayer.id, status: 'full' }],
        features: [{ type: 'Feature', id: zoneId, geometry: square, properties: zoneProperties }],
      })
    if (url.endsWith(`/api/v1/zones/${zoneId}`))
      return json({
        type: 'Feature',
        id: zoneId,
        geometry: square,
        properties: {
          ...zoneProperties,
          meaning: realLayer.meaning,
          limitations: realLayer.limitations,
          attribution: realLayer.attribution,
        },
      })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('first real flood layer (#32)', () => {
  it('lists the CEMS layer from /api/v1/layers without any sample label', async () => {
    serveRealData()
    render(<App />)

    expect(await screen.findByRole('checkbox', { name: realLayer.title })).toBeInTheDocument()
    expect(screen.queryByText(/SAMPLE DATA/)).not.toBeInTheDocument()
    expect(screen.queryByText('Sample')).not.toBeInTheDocument()
  })

  it('asks for the zones inside the layer coverage around Pechea and draws them', async () => {
    const fetchMock = serveRealData()
    render(<App />)

    expect(await screen.findByRole('button', { name: `Select ${zoneId}` })).toBeInTheDocument()
    const zonesUrl = fetchMock.mock.calls.map(([url]) => String(url)).find((url) => url.includes('/api/v1/zones?'))
    const params = new URL(zonesUrl!, 'http://localhost').searchParams
    expect(params.get('layer')).toBe(realLayer.id)
    expect(params.get('bbox')).toBe('27.615888,45.460724,27.867043,45.738409')
  })

  it('shows the real source and date when a polygon is clicked', async () => {
    serveRealData()
    render(<App />)

    fireEvent.click(await screen.findByRole('button', { name: `Select ${zoneId}` }))

    const panel = screen.getByRole('complementary', { name: 'Evidence' })
    expect(await within(panel).findByText('Flooding observed on 2024-09-15.')).toBeInTheDocument()
    const source = within(panel).getByRole('link', { name: realLayer.source_name })
    expect(source).toHaveAttribute('href', realLayer.source_url)
  })
})

describe('screen values come only from the API (#33)', () => {
  it('gets layers and zones only from the API', async () => {
    const fetchMock = serveRealData()
    render(<App />)

    fireEvent.click(await screen.findByRole('button', { name: `Select ${zoneId}` }))
    await screen.findByText('Flooding observed on 2024-09-15.')

    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls.every((url) => url.startsWith('/api/v1/') || url === '/health')).toBe(true)
  })

  it('shows exactly the API values in the layer panel', async () => {
    serveRealData()
    render(<App />)

    const checkbox = await screen.findByRole('checkbox', { name: realLayer.title })
    const item = checkbox.closest('li')!
    expect(within(item).getByText(realLayer.observation_date)).toBeInTheDocument()
    expect(within(item).getByText(realLayer.sensor)).toBeInTheDocument()
    expect(within(item).getByText(String(realLayer.feature_count))).toBeInTheDocument()
    expect(within(item).getByText(`${realLayer.method_version} · dataset ${realLayer.dataset_version}`)).toBeInTheDocument()
    expect(within(item).getByRole('link', { name: realLayer.source_name })).toHaveAttribute('href', realLayer.source_url)
    expect(within(item).getByText(realLayer.meaning)).toBeInTheDocument()
    for (const limitation of realLayer.limitations) {
      expect(within(item).getByText(limitation)).toBeInTheDocument()
    }
  })

  it('shows exactly the API values in the evidence panel', async () => {
    serveRealData()
    render(<App />)

    fireEvent.click(await screen.findByRole('button', { name: `Select ${zoneId}` }))
    const panel = screen.getByRole('complementary', { name: 'Evidence' })
    await within(panel).findByText('Flooding observed on 2024-09-15.')

    expect(within(panel).getByText(zoneId)).toBeInTheDocument()
    expect(within(panel).getByText(zoneProperties.classification)).toBeInTheDocument()
    // measurement is null in the API, so the panel must say so and never show 0.
    expect(within(panel).getByText('Not available')).toBeInTheDocument()
    expect(within(panel).getByText(zoneProperties.observation_date)).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: zoneProperties.source_name })).toHaveAttribute(
      'href',
      zoneProperties.source_url,
    )
    expect(within(panel).getByText(`${zoneProperties.method_version} · dataset ${zoneProperties.dataset_version}`)).toBeInTheDocument()
    expect(within(panel).getByText(realLayer.meaning)).toBeInTheDocument()
    for (const limitation of realLayer.limitations) {
      expect(within(panel).getByText(limitation)).toBeInTheDocument()
    }
    expect(within(panel).getByText(realLayer.attribution)).toBeInTheDocument()
    expect(within(panel).queryByText('Sample')).not.toBeInTheDocument()
  })
})