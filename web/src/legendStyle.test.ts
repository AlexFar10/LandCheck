import { describe, expect, it } from 'vitest'
import {
  COVERAGE_DASH,
  MAPPED_AREA,
  NOT_CLASSIFIED,
  UNCLASSIFIED_COLOR,
  isCemsReference,
  sourceKind,
  legendItems,
  outlineDashes,
  zoneColor,
  zoneLineOpacity,
  zoneOpacity,
  FILL_OPACITY,
  NOT_OBSERVED_OPACITY,
} from './legendStyle'
import type { CoverageStatus, Layer, Zone } from './types'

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
    ...extra,
  }
}

function zone(classification: string | null, coverage_status: CoverageStatus = 'observed'): Zone {
  return {
    type: 'Feature',
    id: `z-${classification}`,
    geometry: { type: 'Polygon', coordinates: [] },
    properties: {
      layer_id: 'ground',
      hazard_type: 'ground_stability',
      classification,
      measurement: -1.5,
      unit: 'mm/year',
      observation_date: '2024-09-15',
      source_name: 'Source',
      source_url: 'https://example.org',
      coverage_status,
      method_version: 'test-0',
      dataset_version: 'v1',
      sample: false,
    },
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

  it('adds "Not classified" only when a zone has no class from the legend', () => {
    const ground = layer('ground', { legend: classes })
    expect(legendItems(ground, [zone('Sinking'), zone('Rising')])).toEqual(classes)
    const withGrey = [...classes, { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR }]
    expect(legendItems(ground, [zone('Sinking'), zone(null)])).toEqual(withGrey)
    expect(legendItems(ground, [zone('Something else')])).toEqual(withGrey)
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

  it('names every status on the map and adds "Not classified" only for zones no entry covers', () => {
    expect(legendItems(s1, [zone(null), zone(null, 'not_observed')])).toEqual([water, noWater])
    const onlyWater = layer('only', { legend: [water] })
    expect(legendItems(onlyWater, [zone(null), zone(null, 'not_observed')])).toEqual([
      water,
      { label: NOT_CLASSIFIED, color: UNCLASSIFIED_COLOR },
    ])
    expect(legendItems(s1, [zone('Unexpected class')])).toContainEqual({
      label: NOT_CLASSIFIED,
      color: UNCLASSIFIED_COLOR,
    })
  })

  it('draws not_observed zones faintly and without an outline', () => {
    expect(zoneOpacity).toEqual([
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

