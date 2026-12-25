import { describe, expect, it } from 'vitest'
import {
  COVERAGE_DASH,
  GRID_FILL_OPACITY,
  MAPPED_AREA,
  NOT_CLASSIFIED,
  UNCLASSIFIED_COLOR,
  isCemsReference,
  isGridLayer,
  sourceKind,
  isUnclassified,
  legendItems,
  outlineDashes,
  zoneColor,
  zoneLineOpacity,
  zoneOpacity,
  FILL_OPACITY,
  NOT_OBSERVED_OPACITY,
  RASTER_OPACITY,
  drawsRaster,
  rasterNote,
  HATCH_IMAGE,
  HATCH_SIZE,
  hatchPixels,
  isHatched,
  registerHatch,
  zoneFillPaint,
} from './legendStyle'
import type { Layer } from './types'

function layer(id: string, extra: Partial<Layer> = {}): Layer {
  return {
    id,
    title: id,
    hazard_type: 'flood_history',
    default_visible: false,
    observation_date: '2024-09-15',
    sensor: null,
    source_name: 'Source',
    source_url: 'https://example.org',
    attribution: 'Source',
    meaning: '',
    limitations: [],
    legend: [{ label: 'Mapped as flooded', color: '#1d4ed8' }],
    feature_count: 0,
    coverage: { type: 'Polygon', coordinates: [] },
    method_version: 'cems-ingest-0.1',
    dataset_version: 'v1',
    sample: false,
    tiles: {
      url: `/api/v1/tiles/${id}/{z}/{x}/{y}.mvt`,
      source_layer: id,
      minzoom: 8,
      maxzoom: 14,
    },
    grid_id: null,
    ...extra,
  }
}


const classes = [
  { label: 'Sinking', color: '#b2182b' },
  { label: 'Rising', color: '#2166ac' },
]

describe('zoneColor', () => {
  it('uses the only legend colour for every zone, whatever its classification', () => {
    // The pilot zones say "Flooded area" while the legend says "Mapped as flooded".
    expect(zoneColor(layer('flood'))).toBe('#1d4ed8')
  })

  it('gives each class its own colour and grey to anything else', () => {
    expect(zoneColor(layer('ground', { legend: classes }))).toEqual([
      'match',
      ['get', 'classification'],
      'Sinking',
      '#b2182b',
      'Rising',
      '#2166ac',
      UNCLASSIFIED_COLOR,
    ])
  })

  it('keeps one colour per label, because MapLibre rejects repeated labels', () => {
    const repeated = [...classes, { label: 'Sinking', color: '#000000' }]
    expect(zoneColor(layer('ground', { legend: repeated }))).toEqual(
      zoneColor(layer('ground', { legend: classes })),
    )
  })

  it('draws a layer without a legend in grey', () => {
    expect(zoneColor(layer('bare', { legend: [] }))).toBe(UNCLASSIFIED_COLOR)
  })
})

describe('legendItems', () => {
  it('names every colour the map can draw', () => {
    expect(legendItems(layer('flood'))).toEqual([{ label: 'Mapped as flooded', color: '#1d4ed8' }])
    expect(legendItems(layer('bare', { legend: [] }))).toEqual([
      { label: MAPPED_AREA, color: UNCLASSIFIED_COLOR },
    ])
  })

  it('adds "Not classified" only when the map has drawn an unclassified zone', () => {
    const ground = layer('ground', { legend: classes })
    expect(legendItems(ground)).toEqual(classes)
    expect(legendItems(ground, false)).toEqual(classes)
    const withGrey = [...classes, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }]
    expect(legendItems(ground, true)).toEqual(withGrey)
  })

  it('never adds "Not classified" to a layer drawn in one colour', () => {
    const flood = layer('flood')
    expect(legendItems(flood, true)).toEqual(flood.legend)
  })
})

describe('isUnclassified', () => {
  const ground = layer('ground', { legend: classes })

  it('is true for a zone zoneColor draws grey', () => {
    // Tiles leave a null class out, so it arrives as undefined.
    for (const classification of [undefined, null, 'Something else', 3]) {
      expect(isUnclassified(ground, { classification })).toBe(true)
    }
  })

  it('is false for a class the legend names', () => {
    for (const entry of classes) expect(isUnclassified(ground, { classification: entry.label })).toBe(false)
  })

  it('is false for a layer drawn in one colour, whatever its zones say', () => {
    expect(isUnclassified(layer('flood'), {})).toBe(false)
    expect(isUnclassified(layer('bare', { legend: [] }), {})).toBe(false)
  })
})

describe('outlineDashes', () => {
  it('gives each layer a different outline and the default layer the solid one', () => {
    const layers = [
      layer('first'),
      layer('default', { default_visible: true }),
      layer('third'),
    ]
    const dashes = outlineDashes(layers)
    expect(dashes.default).toBeNull()
    const patterns = layers.map((l) => JSON.stringify(dashes[l.id]))
    expect(new Set(patterns).size).toBe(3)
  })

  it('never gives a layer the coverage line pattern', () => {
    // The coverage boundary must not look like a layer outline in another colour (PRD 10.4).
    const layers = [layer('a', { default_visible: true }), layer('b'), layer('c'), layer('d')]
    const dashes = outlineDashes(layers)
    for (const l of layers) {
      expect(dashes[l.id]).not.toEqual(COVERAGE_DASH)
    }
    // A dash-dot, so it differs in shape from the plain dashes, not only in length.
    expect(COVERAGE_DASH).toHaveLength(4)
  })
})

describe('grid layers (#76)', () => {
  const cells = layer('cells', { grid_id: 'galati-utm35n-200m-v1' })

  it('tells grid layers from layers that keep the source polygons', () => {
    expect(isGridLayer(cells)).toBe(true)
    expect(isGridLayer(layer('cems'))).toBe(false)
  })

  it('fills grid cells a little more strongly, and not_observed cells as faintly as before', () => {
    expect(zoneOpacity(cells)).toEqual([
      'case',
      ['==', ['get', 'coverage_status'], 'not_observed'],
      NOT_OBSERVED_OPACITY,
      GRID_FILL_OPACITY,
    ])
    expect(GRID_FILL_OPACITY).toBeGreaterThan(FILL_OPACITY)
    expect(GRID_FILL_OPACITY).toBeLessThan(1)
  })

  it('gives grid layers no outline style, so polygon layers keep the solid one first', () => {
    const dashes = outlineDashes([
      layer('cells', { grid_id: 'galati-utm35n-200m-v1', default_visible: true }),
      layer('cems'),
    ])
    expect(dashes.cells).toBeNull()
    expect(dashes.cems).toBeNull()
    expect(Object.keys(dashes).sort()).toEqual(['cells', 'cems'])
  })
})

describe('isCemsReference', () => {
  it('tells the CEMS reference map from our own analysis', () => {
    expect(isCemsReference(layer('flood'))).toBe(true)
    expect(isCemsReference(layer('ground', { method_version: 'egms-cells-0.1' }))).toBe(false)
  })
})

describe('sourceKind', () => {
  it('labels sample data as sample, whatever its method', () => {
    expect(sourceKind({ method_version: 'cems-ingest-0.1', sample: true })).toBe('sample')
    expect(sourceKind({ method_version: 'cems-ingest-0.1', sample: false })).toBe('cems')
    expect(sourceKind({ method_version: 'egms-cells-0.1', sample: false })).toBe('analysis')
    // Official ANAR data is a reference map, never our own analysis (review of #143).
    expect(sourceKind({ method_version: 'anar-ingest-0.1', sample: false })).toBe('anar')
    expect(sourceKind({ method_version: 'anar-ingest-0.1', sample: true })).toBe('sample')
  })
})

describe('legend entries with a coverage_status (#76)', () => {
  const water = { label: 'Water mapped in the cell', color: '#0e7490', coverage_status: 'observed' as const }
  const noWater = { label: 'In the scene, no water mapped', color: '#64748b', coverage_status: 'not_observed' as const }
  const s1 = layer('s1', { legend: [water, noWater], method_version: 's1-flood-0.1+cells-0.1' })

  it('colours zones without a class by their status', () => {
    expect(zoneColor(s1)).toEqual([
      'match',
      ['get', 'coverage_status'],
      'observed',
      '#0e7490',
      'not_observed',
      '#64748b',
      UNCLASSIFIED_COLOR,
    ])
  })

  it('uses the class when a zone has one, and the status when it does not', () => {
    const mixed = layer('mixed', { legend: [{ label: 'Mapped as flooded', color: '#1d4ed8' }, water] })
    expect(zoneColor(mixed)).toEqual([
      'case',
      ['==', ['get', 'classification'], null],
      ['match', ['get', 'coverage_status'], 'observed', '#0e7490', UNCLASSIFIED_COLOR],
      ['match', ['get', 'classification'], 'Mapped as flooded', '#1d4ed8', UNCLASSIFIED_COLOR],
    ])
  })

  it('counts a zone as unclassified only when no entry covers it', () => {
    // Tiles leave a null class out, so a zone with no class has no classification property.
    expect(isUnclassified(s1, { coverage_status: 'observed' })).toBe(false)
    expect(isUnclassified(s1, { coverage_status: 'not_observed' })).toBe(false)
    expect(isUnclassified(s1, { classification: null, coverage_status: 'observed' })).toBe(false)
    const onlyWater = layer('only', { legend: [water] })
    expect(isUnclassified(onlyWater, { coverage_status: 'observed' })).toBe(false)
    expect(isUnclassified(onlyWater, { coverage_status: 'not_observed' })).toBe(true)
    expect(isUnclassified(s1, { classification: 'Unexpected class', coverage_status: 'observed' })).toBe(true)
    const mixed = layer('mixed', { legend: [{ label: 'Mapped as flooded', color: '#1d4ed8' }, water] })
    expect(isUnclassified(mixed, { classification: 'Mapped as flooded' })).toBe(false)
    expect(isUnclassified(mixed, { classification: 'Water mapped in the cell' })).toBe(true)
  })

  it('names every status on the map and adds "Not classified" only when the map drew grey', () => {
    expect(legendItems(s1)).toEqual([water, noWater])
    const onlyWater = layer('only', { legend: [water] })
    expect(legendItems(onlyWater, true)).toEqual([
      water,
      { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR },
    ])
  })

  it('draws not_observed zones faintly and without an outline', () => {
    expect(zoneOpacity(layer('cems'))).toEqual([
      'case',
      ['==', ['get', 'coverage_status'], 'not_observed'],
      NOT_OBSERVED_OPACITY,
      FILL_OPACITY,
    ])
    expect(zoneLineOpacity).toEqual(['case', ['==', ['get', 'coverage_status'], 'not_observed'], 0, 1])
    expect(NOT_OBSERVED_OPACITY).toBeLessThan(FILL_OPACITY)
  })

  it('leaves legends without statuses as they were', () => {
    expect(zoneColor(layer('cems'))).toBe('#1d4ed8')
  })
})


describe('grid layers drawn from their raster (#98)', () => {
  const raster = {
    url: '/api/v1/layers/s1/raster.png',
    resolution_m: 10,
    tiles: '/api/v1/tiles/s1/{z}/{x}/{y}.png',
    classes: [{ label: 'Water mapped', legend_label: 'Water mapped in the cell' }],
  }
  const withRaster = layer('s1', { grid_id: 'galati-utm35n-200m-v1', raster })

  it('draws only grid layers with a raster from it', () => {
    expect(drawsRaster(withRaster)).toBe(true)
    expect(drawsRaster(layer('cells', { grid_id: 'galati-utm35n-200m-v1' }))).toBe(false)
    expect(drawsRaster(layer('cells', { grid_id: 'galati-utm35n-200m-v1', raster: null }))).toBe(false)
    expect(drawsRaster(layer('cems', { raster }))).toBe(false)
  })

  it('keeps the cells invisible but on the map, so a click still selects one', () => {
    expect(zoneOpacity(withRaster)).toBe(0)
    expect(zoneOpacity(layer('cells', { grid_id: 'galati-utm35n-200m-v1' }))).not.toBe(0)
  })

  it('draws the raster as strongly as the cells it replaces', () => {
    expect(RASTER_OPACITY).toBe(GRID_FILL_OPACITY)
  })

  it('says in the legend that the map shows the source pixels and a click the cell', () => {
    expect(rasterNote(withRaster)).toBe(
      'Drawn from the 10 m source pixels. A click selects the grid cell.',
    )
    expect(rasterNote(layer('cells', { grid_id: 'galati-utm35n-200m-v1' }))).toBeNull()
  })
})

describe('the hatch of a modelled hazard zone (#143)', () => {
  const zone = layer('anar', { hazard_type: 'flood_hazard_zone', method_version: 'anar-ingest-0.1' })

  it('hatches only modelled hazard zones', () => {
    expect(isHatched(zone)).toBe(true)
    expect(isHatched(layer('flood'))).toBe(false)
    expect(isHatched(layer('ground', { hazard_type: 'ground_stability' }))).toBe(false)
  })

  it('fills a hazard zone with the hatch image, and other layers with their colour', () => {
    expect(zoneFillPaint(zone)).toMatchObject({ 'fill-pattern': HATCH_IMAGE })
    expect(zoneFillPaint(zone)).not.toHaveProperty('fill-color')
    expect(zoneFillPaint(layer('flood'))).toEqual({
      'fill-color': '#1d4ed8',
      'fill-opacity': zoneOpacity(layer('flood')),
      'fill-antialias': false,
    })
  })

  it('draws the hatch as diagonal flood-blue lines, never purple or green', () => {
    const data = hatchPixels()
    expect(data.length).toBe(HATCH_SIZE * HATCH_SIZE * 4)
    const drawn = [...Array(HATCH_SIZE * HATCH_SIZE).keys()].filter((i) => data[i * 4 + 3] === 255)
    expect(drawn).toHaveLength(HATCH_SIZE * 2) // two pixels of every row
    for (const i of drawn) expect([...data.slice(i * 4, i * 4 + 3)]).toEqual([0x1d, 0x4e, 0xd8])
    expect(data.filter((_, i) => i % 4 === 3).some((alpha) => alpha === 0)).toBe(true) // gaps between lines
  })

  // MapLibre waits for the resolver before it draws the tile that asked. It fires the
  // `styleimagemissing` event only after it has answered that tile, so an image added there leaves
  // the first tiles without their hatch.
  it('gives the map the image before the tile that asked is drawn, once', () => {
    const images = new Set<string>()
    const added: string[] = []
    let resolve: (id: string) => void | Promise<void> = () => {}
    const map = {
      setMissingStyleImageResolver: (r: typeof resolve) => void (resolve = r),
      hasImage: (id: string) => images.has(id),
      addImage: (id: string) => {
        images.add(id)
        added.push(id)
      },
    }
    registerHatch(map as never)
    void resolve('something-else')
    expect(added).toEqual([])
    // Two tiles can ask at the same time.
    void resolve(HATCH_IMAGE)
    void resolve(HATCH_IMAGE)
    expect(added).toEqual([HATCH_IMAGE])
  })
})
