import { describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { reportUnclassified } from './reportUnclassified'
import type { Layer } from './types'

// The real map needs WebGL, which jsdom lacks. Only the two methods the function uses are faked.
function fakeMap(features: Record<string, Record<string, unknown>[]>) {
  return {
    getSource: (id: string) => (id.slice('zones-'.length) in features ? {} : undefined),
    querySourceFeatures: vi.fn((id: string) =>
      features[id.slice('zones-'.length)].map((properties) => ({ properties })),
    ),
  } as unknown as MapLibreMap & { querySourceFeatures: ReturnType<typeof vi.fn> }
}

function layer(id: string, labels: string[]): Layer {
  return {
    id,
    title: id,
    hazard_type: 'ground_stability',
    default_visible: true,
    observation_date: '2025-01-01',
    sensor: null,
    source_name: 'Source',
    source_url: 'https://example.org',
    attribution: 'Source',
    meaning: '',
    limitations: [],
    legend: labels.map((label) => ({ label, color: '#542788' })),
    feature_count: 1,
    coverage: { type: 'Polygon', coordinates: [] },
    method_version: 'egms-cells-0.1',
    dataset_version: 'v2',
    sample: false,
    tiles: { url: `/api/v1/tiles/${id}/{z}/{x}/{y}.mvt`, source_layer: id, minzoom: 8, maxzoom: 14 },
    grid_id: null,
  }
}

const ground = layer('ground', ['Sinking', 'Rising'])

describe('reportUnclassified', () => {
  it('reports a layer once its loaded tiles hold a zone without a class from the legend', () => {
    // A null class is left out of a tile, so the property is missing.
    const map = fakeMap({ ground: [{ classification: 'Sinking' }, {}] })
    const onChange = vi.fn()
    const reported: Record<string, boolean> = {}
    reportUnclassified(map, [ground], { ground: true }, reported, onChange)
    expect(onChange).toHaveBeenCalledWith('ground', true)
    expect(map.querySourceFeatures).toHaveBeenCalledWith('zones-ground', { sourceLayer: 'ground' })
    // Nothing changed, so nothing is reported again.
    reportUnclassified(map, [ground], { ground: true }, reported, onChange)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('reports false again when the loaded tiles hold only named classes', () => {
    const onChange = vi.fn()
    const reported: Record<string, boolean> = { ground: true }
    const map = fakeMap({ ground: [{ classification: 'Sinking' }, { classification: 'Rising' }] })
    reportUnclassified(map, [ground], { ground: true }, reported, onChange)
    expect(onChange).toHaveBeenCalledWith('ground', false)
  })

  it('counts an unknown class as unclassified', () => {
    const onChange = vi.fn()
    const map = fakeMap({ ground: [{ classification: 'Something else' }] })
    reportUnclassified(map, [ground], { ground: true }, {}, onChange)
    expect(onChange).toHaveBeenCalledWith('ground', true)
  })

  it('follows coverage_status entries for zones without a class', () => {
    const water = { label: 'Water mapped in the cell', color: '#0e7490', coverage_status: 'observed' as const }
    const s1 = { ...layer('s1', []), legend: [water] }
    const onChange = vi.fn()
    reportUnclassified(fakeMap({ s1: [{ coverage_status: 'observed' }] }), [s1], { s1: true }, {}, onChange)
    expect(onChange).not.toHaveBeenCalled()
    reportUnclassified(fakeMap({ s1: [{ coverage_status: 'not_observed' }] }), [s1], { s1: true }, {}, onChange)
    expect(onChange).toHaveBeenCalledWith('s1', true)
  })

  it('skips hidden layers and layers drawn in one colour', () => {
    const flood = layer('flood', ['Mapped as flooded'])
    const map = fakeMap({ ground: [{}], flood: [{}] })
    const onChange = vi.fn()
    reportUnclassified(map, [ground, flood], { ground: false, flood: true }, {}, onChange)
    expect(onChange).not.toHaveBeenCalled()
  })
})
