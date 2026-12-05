import { describe, expect, it } from 'vitest'
import {
  COVERAGE_DASH,
  MAPPED_AREA,
  NOT_CLASSIFIED,
  UNCLASSIFIED_COLOR,
  isCemsReference,
  sourceKind,
  isUnclassified,
  legendItems,
  outlineDashes,
  zoneColor,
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
      expect(isUnclassified(ground, classification)).toBe(true)
    }
  })

  it('is false for a class the legend names', () => {
    for (const entry of classes) expect(isUnclassified(ground, entry.label)).toBe(false)
  })

  it('is false for a layer drawn in one colour, whatever its zones say', () => {
    expect(isUnclassified(layer('flood'), undefined)).toBe(false)
    expect(isUnclassified(layer('bare', { legend: [] }), undefined)).toBe(false)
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
  })
})
