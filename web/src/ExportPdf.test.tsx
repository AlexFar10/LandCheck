import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { StyleSpecification } from 'maplibre-gl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DISCLAIMER } from './copy'
import { EXPORT_TIMEOUT_MS } from './ExportPdf'
import { MAP_PIXELS, type ExportView } from './exportStyle'
import { isoDate } from './prepareReport'
import type { Place } from './types'

const CEMS = 'cems'
const S1 = 's1'
const GROUND = 'ground'
const HIDDEN = 'hidden'

// MapLibre needs WebGL, which jsdom lacks. The stand-in for the live map selects a zone or a
// place. The one for the export map records what it was asked to draw.
vi.mock('./MapView', () => ({
  MapView: ({
    onSelect,
    onSelectPoint,
  }: {
    onSelect: (zoneId: string, layerId: string, place: Place) => void
    onSelectPoint: (lng: number, lat: number) => void
  }) => (
    <>
      <button type="button" onClick={() => onSelect('cems-1', 'cems', { lng: 27.705, lat: 45.605 })}>
        Select zone
      </button>
      <button type="button" onClick={() => onSelect('cems-1', 'cems', { lng: 27.708, lat: 45.608 })}>
        Select zone elsewhere
      </button>
      <button type="button" onClick={() => onSelectPoint(27.9, 45.5)}>
        Click empty map
      </button>
    </>
  ),
}))
const drawExportMap = vi.hoisted(() => vi.fn())
vi.mock('./exportMap', () => ({ drawExportMap }))

const square = {
  type: 'Polygon',
  coordinates: [[[27.7, 45.6], [27.71, 45.6], [27.71, 45.61], [27.7, 45.61], [27.7, 45.6]]],
}

// Invented test data.
function layer(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `Layer ${id}`,
    hazard_type: 'flood_history',
    default_visible: true,
    observation_date: '2024-09-15',
    sensor: 'PAZ',
    source_name: `Source ${id}`,
    source_url: `https://example.org/${id}`,
    attribution: `Citation ${id}`,
    meaning: `Meaning ${id}`,
    limitations: [`Limitation ${id}`],
    legend: [{ label: `Legend ${id}`, color: '#1d4ed8' }],
    feature_count: 1,
    coverage: square,
    method_version: 'test-0',
    dataset_version: 'v9',
    sample: false,
    tiles: { url: `/api/v1/tiles/${id}/{z}/{x}/{y}.mvt`, source_layer: id, minzoom: 8, maxzoom: 14 },
    grid_id: null,
    raster: null,
    ...overrides,
  }
}
const GRID = 'galati-utm35n-200m-v1'
const SWITCHED_OFF =
  "Not included: this module's layers were switched off for this report. This does not mean the area is safe."
const allLayers = () => [
  layer(CEMS, { method_version: 'cems-ingest-0.1' }),
  layer(S1, {
    grid_id: GRID,
    legend: [{ label: 'Water mapped in the cell', color: '#0e7490', coverage_status: 'observed' }],
    raster: {
      url: `/api/v1/layers/${S1}/raster.png`,
      resolution_m: 10,
      tiles: `/api/v1/tiles/${S1}/{z}/{x}/{y}.png`,
      classes: [{ label: 'Water mapped', legend_label: 'Water mapped in the cell' }],
    },
  }),
  layer(GROUND, { hazard_type: 'ground_stability', grid_id: GRID }),
  layer(HIDDEN, { default_visible: false }),
]

type TestLayer = ReturnType<typeof layer>

function zone(of: TestLayer, overrides: Record<string, unknown> = {}) {
  return {
    type: 'Feature',
    id: `${of.id}-1`,
    geometry: square,
    properties: {
      layer_id: of.id,
      hazard_type: of.hazard_type,
      classification: null,
      measurement: null,
      unit: null,
      observation_date: of.observation_date,
      source_name: of.source_name,
      source_url: of.source_url,
      coverage_status: 'observed',
      method_version: of.method_version,
      dataset_version: of.dataset_version,
      sample: of.sample,
      meaning: of.meaning,
      limitations: of.limitations,
      attribution: of.attribution,
      ...overrides,
    },
  }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const failure = (status: number, code: string, message: string) =>
  json({ error: { code, message, details: {} } }, status)

/** Serves the test data. `override` answers first, so a test can break one request. */
function serve({
  layers = allLayers(),
  override = () => undefined,
}: {
  layers?: TestLayer[]
  override?: (url: URL, init?: RequestInit) => Response | Promise<Response> | undefined
} = {}) {
  const zones = [
    zone(layers[0]),
    ...layers.filter((l) => l.id === GROUND).map((l) => zone(l, { measurement: 0, unit: 'mm/year' })),
  ]
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const answer = override(url, init)
    if (answer) return answer
    if (url.pathname === '/api/v1/layers') return json({ layers })
    if (url.pathname === '/api/v1/zones') {
      const [west, south, east, north] = url.searchParams.get('bbox')!.split(',').map(Number)
      const only = url.searchParams.get('layer')
      const hit = west < 27.71 && east > 27.7 && south < 45.61 && north > 45.6
      return json({
        type: 'FeatureCollection',
        features: hit ? zones.filter((z) => !only || z.properties.layer_id === only) : [],
        coverage: layers.map((l) => ({ layer_id: l.id, status: hit ? 'full' : 'none' })),
      })
    }
    if (url.pathname.endsWith('/raster.png')) return new Response(new Blob(['png']))
    const found = zones.find((z) => url.pathname === `/api/v1/zones/${z.id}`)
    return found ? json(found) : json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  const urls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url), 'http://localhost'))
  return { urls }
}

const print = vi.fn()

beforeEach(() => {
  document.title = 'Land Check'
  drawExportMap.mockReset().mockResolvedValue({ image: 'data:image/png;base64,AA==', basemap: true })
  print.mockReset()
  vi.stubGlobal('print', print)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const exportButton = () => screen.findByRole('button', { name: 'Export PDF' })

async function startExport(select = 'Select zone', switchOff: string[] = []) {
  render(<App />)
  await screen.findByRole('checkbox', { name: 'Layer cems' })
  for (const id of switchOff) fireEvent.click(screen.getByRole('checkbox', { name: `Layer ${id}` }))
  fireEvent.click(screen.getByRole('button', { name: select }))
  fireEvent.click(await exportButton())
}

async function exportReport(select?: string, switchOff?: string[]) {
  await startExport(select, switchOff)
  await waitFor(() => expect(print).toHaveBeenCalledOnce())
  return screen.getByRole('article', { name: 'Evidence report' })
}

async function expectNoPdf() {
  expect(await screen.findByText('The export failed. No PDF was created.')).toBeInTheDocument()
  expect(print).not.toHaveBeenCalled()
  expect(document.querySelector('.print-report')).toBeNull()
}

const drawn = () => drawExportMap.mock.calls[0] as [StyleSpecification, ExportView, AbortSignal]

describe('the export button', () => {
  it('appears only with a selected place and a visible layer', async () => {
    serve()
    render(<App />)
    await screen.findByRole('checkbox', { name: 'Layer cems' })
    expect(screen.queryByRole('button', { name: 'Export PDF' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Click empty map' }))
    expect(await exportButton()).toBeInTheDocument()
    for (const id of [CEMS, S1, GROUND])
      fireEvent.click(screen.getByRole('checkbox', { name: `Layer ${id}` }))
    expect(screen.queryByRole('button', { name: 'Export PDF' })).toBeNull()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Layer cems' }))
    expect(await exportButton()).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.queryByRole('button', { name: 'Export PDF' })).toBeNull()
  })
})

describe('the report', () => {
  it("holds every visible layer's evidence, the credits and the disclaimer", async () => {
    serve()
    const report = await exportReport()
    const credits = within(report).getByRole('region', { name: 'Data credits' })
    for (const id of [CEMS, S1, GROUND]) {
      const evidence = within(report).getByRole('region', { name: `Layer ${id}` })
      expect(evidence).toHaveTextContent(`Meaning ${id}`)
      expect(evidence).toHaveTextContent(`Limitation ${id}`)
      expect(evidence).toHaveTextContent('2024-09-15')
      expect(within(evidence).getByRole('link', { name: `Source ${id}` })).toHaveAttribute(
        'href',
        `https://example.org/${id}`,
      )
      expect(credits).toHaveTextContent(`Citation ${id}`)
    }
    expect(credits).toHaveTextContent('OpenStreetMap')
    expect(report).not.toHaveTextContent('Layer hidden')
    // Once, at the top.
    expect(within(report).getAllByText(DISCLAIMER)).toHaveLength(1)
    expect(within(report).getByText(DISCLAIMER).closest('header')).not.toBeNull()
    expect(report).toHaveTextContent('45.6050° N, 27.7050° E')
    expect(report).toHaveTextContent(isoDate(new Date()))
    expect(report).not.toHaveTextContent('SAMPLE DATA')
    expect(report).not.toHaveTextContent('OpenCage')
    // Nothing in it needs a click.
    expect(within(report).queryByRole('button')).toBeNull()
  })

  it('starts with a summary: one row per visible layer, and the module without one (#151)', async () => {
    serve()
    const report = await exportReport()
    const table = within(report).getByRole('table', { name: 'Summary by layer' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual([
      'FloodLayer cems',
      'FloodLayer s1',
      'Ground stabilityLayer ground',
      'Land use',
    ])
    expect(rows[0]).toHaveTextContent('ObservedFlooding observed on 2024-09-15.CEMS reference')
    expect(rows[1]).toHaveTextContent(
      'Not observedNo flooding mapped in this acquisition. This does not mean the area is safe.',
    )
    expect(rows[3]).toHaveTextContent('Not assessedThis module has not been assessed here.')
    expect(report).not.toHaveTextContent('Layer hidden')
    expect(report).toHaveTextContent('The report does not combine them into one score.')
    // Before the map and the evidence.
    const map = within(report).getByRole('region', { name: 'Map' })
    expect(table.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('leaves the citation and technical details to the evidence panel', async () => {
    serve()
    const report = await exportReport()
    // With a zone (cems) and without one (s1). The credits hold each citation once.
    for (const id of [CEMS, S1, GROUND])
      expect(within(report).getAllByText(`Citation ${id}`)).toHaveLength(1)
    expect(report).not.toHaveTextContent('Citation and technical details')
    expect(report).not.toHaveTextContent('cems-1')
    expect(report).not.toHaveTextContent('cems-ingest-0.1')
    expect(report).not.toHaveTextContent('dataset v9')

    const panel = screen.getByRole('complementary', { name: 'Evidence' })
    fireEvent.click(
      within(panel).getByRole('button', { name: 'Citation and technical details', hidden: true }),
    )
    expect(panel).toHaveTextContent('Citation cems')
    expect(panel).toHaveTextContent('Zonecems-1')
    expect(panel).toHaveTextContent('cems-ingest-0.1 · dataset v9')
  })

  it('prints null as "Not available", 0 as 0, and never calls a place safe', async () => {
    serve()
    const report = await exportReport()
    const region = (name: string) => within(report).getByRole('region', { name })
    expect(region('Layer cems')).toHaveTextContent('MeasurementNot available')
    expect(region('Layer ground')).toHaveTextContent('Measurement0 mm/year')
    // Covered, but without a zone here.
    expect(region('Layer s1')).toHaveTextContent(
      'No flooding mapped in this acquisition. This does not mean the area is safe.',
    )
    expect(region('Layer s1')).toHaveTextContent('MeasurementNot available')
    expect(region('Land use')).toHaveTextContent('This module has not been assessed here.')
    expect(region('Land use')).not.toHaveTextContent('This layer')
    expect(report).not.toHaveTextContent(/low risk|is safe\b(?<!does not mean the area is safe)/i)
  })

  it('says when all layers of a module were switched off', async () => {
    serve()
    const report = await exportReport('Select zone', [GROUND])
    const ground = within(report).getByRole('region', { name: 'Ground stability' })
    // The whole card: no status badge and no values.
    expect(ground.textContent).toBe(`Ground stability${SWITCHED_OFF}`)
    expect(report).not.toHaveTextContent('Layer ground')
    expect(report).not.toHaveTextContent('Citation ground')
    // Flood still has evidence, and Land use has no layer at all. The summary row (#151) says
    // the same as the card, and has no status either.
    expect(within(report).getAllByText(SWITCHED_OFF)).toHaveLength(2)
    const row = within(within(report).getByRole('table', { name: 'Summary by layer' })).getByRole('row', {
      name: /^Ground stability/,
    })
    expect(row).toHaveTextContent(`Ground stability${SWITCHED_OFF}`)
    expect(row).not.toHaveTextContent(/Observed|No data|Not assessed/)
    expect(within(report).getByRole('region', { name: 'Land use' })).toHaveTextContent('Not assessed')
  })

  it('does not call a module switched off while one of its layers is on', async () => {
    serve()
    // The flood layers s1 and "hidden" are off, cems is on. Ground stability is on.
    const report = await exportReport('Select zone', [S1])
    expect(report).not.toHaveTextContent('switched off')
    expect(within(report).getByRole('region', { name: 'Layer cems' })).toBeInTheDocument()
    expect(within(report).getByRole('region', { name: 'Layer ground' })).toHaveTextContent(
      'Measurement0 mm/year',
    )
  })

  it('says there is no data outside the coverage', async () => {
    serve()
    const report = await exportReport('Click empty map')
    expect(within(report).getByRole('region', { name: 'Layer cems' })).toHaveTextContent(
      'No data for this area. This does not mean the area is safe.',
    )
  })

  it('uses the last clicked place in a zone that was already selected', async () => {
    serve()
    render(<App />)
    await screen.findByRole('checkbox', { name: 'Layer cems' })
    fireEvent.click(screen.getByRole('button', { name: 'Select zone' }))
    await exportButton()
    fireEvent.click(screen.getByRole('button', { name: 'Select zone elsewhere' }))
    fireEvent.click(await exportButton())
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    expect(screen.getByRole('article')).toHaveTextContent('45.6080° N, 27.7080° E')
  })

  it('keeps the selected zone when the point query just misses its edge', async () => {
    serve({
      override: (url) =>
        url.pathname === '/api/v1/zones' && !url.searchParams.has('layer')
          ? json({ type: 'FeatureCollection', features: [], coverage: [] })
          : undefined,
    })
    const report = await exportReport()
    expect(within(report).getByRole('region', { name: 'Layer cems' })).toHaveTextContent(
      'Flooding observed on 2024-09-15.',
    )
  })

  it('names the searched address, says it is about the area, and credits the search', async () => {
    const label = 'Strada Galați, Pechea'
    serve({
      override: (url) =>
        url.pathname === '/api/v1/geocode'
          ? json({ lng: 27.705, lat: 45.605, label, in_pilot: true })
          : undefined,
    })
    let title = ''
    print.mockImplementation(() => {
      title = document.title
    })
    render(<App />)
    await screen.findByRole('checkbox', { name: 'Layer cems' })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: label } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    fireEvent.click(await exportButton())
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    const report = screen.getByRole('article', { name: 'Evidence report' })
    expect(report).toHaveTextContent(`Address${label}`)
    expect(report).toHaveTextContent('45.6050° N, 27.7050° E')
    expect(report).toHaveTextContent('It is not a finding about one property.')
    expect(report).toHaveTextContent('Address search by OpenCage')
    // The address is private, so it stays out of the suggested file name.
    expect(title).not.toContain('Pechea')
  })

  it('labels sample data', async () => {
    serve({ layers: [layer(CEMS, { sample: true })] })
    expect(await exportReport()).toHaveTextContent('SAMPLE DATA: this report holds invented data')
  })
})

describe('the map', () => {
  it('draws a raster layer from raster.png for exactly the area and size of the map', async () => {
    const { urls } = serve()
    const report = await exportReport()
    const [style, view] = drawn()
    const images = urls().filter((url) => url.pathname.endsWith('/raster.png'))
    expect(images).toHaveLength(1)
    expect(images[0].pathname).toBe('/api/v1/layers/s1/raster.png')
    expect(images[0].searchParams.get('bbox')).toBe(view.bbox.join(','))
    expect(images[0].searchParams.get('width')).toBe(String(MAP_PIXELS.width))
    expect(images[0].searchParams.get('height')).toBe(String(MAP_PIXELS.height))
    expect(style.sources['raster-s1']).toMatchObject({ type: 'image' })
    expect(style.sources['zones-s1']).toBeUndefined()

    // The legend names the pixel classes, not the cells' legend.
    const legend = within(report).getByRole('list', { name: 'Legend: Layer s1' })
    expect(legend).toHaveTextContent(/^Water mapped$/)
    expect(legend.parentElement).toHaveTextContent('Drawn from the 10 m source pixels. Source: Source s1.')
    expect(legend.parentElement).not.toHaveTextContent('200 m cells')
  })

  it('draws a grid layer without a raster as cells without outlines, and says so', async () => {
    serve()
    const report = await exportReport()
    const [style] = drawn()
    const ids = style.layers.map((l) => l.id)
    expect(ids).toContain('zones-ground-fill')
    expect(ids).not.toContain('zones-ground-line')
    const legend = within(report).getByRole('list', { name: 'Legend: Layer ground' })
    expect(legend.parentElement).toHaveTextContent('Shown as 200 m cells')
  })

  it('draws published polygons with their outline and unsimplified', async () => {
    serve()
    const report = await exportReport()
    const [style] = drawn()
    expect(style.layers.map((l) => l.id)).toContain('zones-cems-line')
    expect(style.sources['zones-cems']).toMatchObject({ type: 'geojson', tolerance: 0 })
    const legend = within(report).getByRole('list', { name: 'Legend: Layer cems' })
    expect(legend.parentElement).toHaveTextContent('Polygons as published by the source')
  })

  it('prints without the basemap when it is not available, and says so', async () => {
    drawExportMap.mockResolvedValue({ image: 'data:image/png;base64,AA==', basemap: false })
    serve()
    const report = await exportReport()
    expect(report).toHaveTextContent('Basemap not available. Layers are drawn without it.')
    expect(report).not.toHaveTextContent('OpenStreetMap')
  })
})

describe('printing', () => {
  it('names the file after the place and date, and puts the page back afterwards', async () => {
    let title = ''
    print.mockImplementation(() => {
      title = document.title
    })
    serve()
    await exportReport()
    expect(title).toBe(`Land Check evidence 45.6050, 27.7050 ${isoDate(new Date())}`)
    act(() => {
      window.dispatchEvent(new Event('afterprint'))
    })
    expect(document.title).toBe('Land Check')
    expect(document.querySelector('.print-report')).toBeNull()
  })
})

describe('a failed export', () => {
  it.each([
    ['the evidence', (url: URL) => url.pathname === '/api/v1/zones' && !url.searchParams.has('layer')],
    ["a layer's zones", (url: URL) => url.searchParams.get('layer') === GROUND],
    ["a zone's details", (url: URL) => url.pathname === '/api/v1/zones/ground-1'],
    ['a raster', (url: URL) => url.pathname.endsWith('/raster.png')],
  ])('gives an error and no PDF when %s cannot be loaded', async (_, broken) => {
    serve({ override: (url) => (broken(url) ? failure(500, 'INTERNAL_ERROR', 'Broken.') : undefined) })
    await startExport()
    await expectNoPdf()
  })

  it('gives an error and no PDF when the map cannot be drawn, and can be tried again', async () => {
    drawExportMap.mockRejectedValueOnce(new Error('no WebGL'))
    serve()
    await startExport()
    await expectNoPdf()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
  })

  it("shows the API's message when there were too many requests", async () => {
    const message = 'Too many map images were requested. Wait a moment and try again.'
    serve({
      override: (url) =>
        url.pathname.endsWith('/raster.png') ? failure(429, 'TOO_MANY_REQUESTS', message) : undefined,
    })
    await startExport()
    await expectNoPdf()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  it('goes to sign-in when the session is lost', async () => {
    serve({
      override: (url) =>
        url.pathname.endsWith('/raster.png') ? failure(401, 'UNAUTHENTICATED', 'Sign in.') : undefined,
    })
    await startExport()
    expect(await screen.findByRole('tab', { name: 'Sign in' })).toBeInTheDocument()
    expect(print).not.toHaveBeenCalled()
  })

  it('stops after 60 seconds', async () => {
    drawExportMap.mockImplementation(
      (_style, _view, signal: AbortSignal) =>
        new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    )
    serve()
    render(<App />)
    await screen.findByRole('checkbox', { name: 'Layer cems' })
    fireEvent.click(screen.getByRole('button', { name: 'Select zone' }))
    const button = await exportButton()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fireEvent.click(button)
    expect(screen.getByRole('status')).toHaveTextContent('This can take up to 60 seconds')
    await vi.waitFor(() => expect(drawExportMap).toHaveBeenCalled())
    await act(() => vi.advanceTimersByTimeAsync(EXPORT_TIMEOUT_MS))
    vi.useRealTimers()
    await expectNoPdf()
    expect(screen.getByRole('alert')).toHaveTextContent('It took longer than 60 seconds.')
  })

  it('prints nothing after Cancel', async () => {
    let finish: (image: unknown) => void = () => {}
    drawExportMap.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    serve()
    await startExport()
    await waitFor(() => expect(drawExportMap).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(drawn()[2].aborted).toBe(true)
    await act(async () => finish({ image: 'data:image/png;base64,AA==', basemap: true }))
    expect(print).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
