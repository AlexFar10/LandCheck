import type { Layer, LayerSummary, SummaryResponse } from '../types'

/** Test layers and figures for the pages. Every value is invented for the tests (not real). */
const base: Layer = {
  id: 'x',
  title: 'x',
  hazard_type: 'flood_history',
  default_visible: false,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Test source (not real)',
  source_url: 'https://example.org/source',
  attribution: 'Test citation (not real)',
  meaning: 'Test meaning (not real).',
  limitations: ['Test limitation (not real).'],
  legend: [],
  feature_count: 0,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'test-0',
  dataset_version: 'v0',
  sample: false,
  tiles: { url: '/api/v1/tiles/x/{z}/{x}/{y}.mvt', source_layer: 'x', minzoom: 8, maxzoom: 14 },
  grid_id: null,
}

const layer = (over: Partial<Layer>): Layer => ({ ...base, ...over })

export const floodMapped = layer({
  id: 'flood_mapped',
  title: 'Flood extent, test reference (not real)',
  observation_date: '2001-05-02',
  method_version: 'cems-ingest-0.1',
  legend: [{ label: 'Flooded area', color: '#1d4ed8' }],
})
export const floodGrid = layer({
  id: 'flood_grid',
  title: 'Flood extent, test grid (not real)',
  observation_date: '2001-05-01',
  grid_id: 'test-grid',
  legend: [
    { label: 'Water mapped in the cell', color: '#0e7490', coverage_status: 'observed' },
    { label: 'In the scene, no water mapped', color: '#64748b', coverage_status: 'not_observed' },
  ],
})
export const hazardZone = layer({
  id: 'hazard_zone',
  title: 'Flood-hazard zone, test (not real)',
  hazard_type: 'flood_hazard_zone',
  method_version: 'anar-ingest-0.1',
})
export const ground = layer({
  id: 'ground',
  title: 'Ground movement, test (not real)',
  hazard_type: 'ground_stability',
  method_version: 'ground-egms-cells-0.1',
  grid_id: 'test-grid',
  legend: [{ label: 'Measured velocity', color: '#8b7355' }],
})
const vegLegend = [
  { label: 'Low (test)', color: '#A6611A' },
  { label: 'Middle (test)', color: '#DFC27D' },
  { label: 'High (test)', color: '#018571' },
]
export const veg2023 = layer({
  id: 'veg_2023',
  title: 'Summer vegetation (test), 2023',
  hazard_type: 'land_use',
  grid_id: 'test-grid',
  legend: vegLegend,
})
export const veg2024 = layer({ ...veg2023, id: 'veg_2024', title: 'Summer vegetation (test), 2024' })

const fig = (l: Layer, over: Partial<LayerSummary>): LayerSummary => ({
  layer_id: l.id,
  title: l.title,
  hazard_type: l.hazard_type,
  observation_date: l.observation_date,
  source_name: l.source_name,
  method_version: l.method_version,
  dataset_version: l.dataset_version,
  sample: l.sample,
  zones: 0,
  observed_zones: 0,
  not_observed_zones: 0,
  observed_area_ha: 0,
  coverage_area_ha: 0,
  area_crs: 'EPSG:32635',
  classes: [],
  measurement: null,
  ...over,
})

export const layers = [floodMapped, floodGrid, hazardZone, ground, veg2023, veg2024]

export const summary: SummaryResponse = {
  dataset_id: 'test',
  dataset_version: 'v0',
  sample: false,
  layers: [
    fig(floodMapped, { zones: 12, observed_zones: 12, observed_area_ha: 345.6, coverage_area_ha: 9000 }),
    fig(floodGrid, {
      zones: 1000,
      observed_zones: 40,
      not_observed_zones: 960,
      observed_area_ha: 160,
      coverage_area_ha: 4000,
      measurement: { unit: '%', zones: 40, median: 12.5, min: 1, max: 100, histogram: [{ lower: 0, upper: 100, zones: 40 }] },
    }),
    fig(hazardZone, { zones: 3, observed_zones: 3, observed_area_ha: 7890.1, coverage_area_ha: 7890.1 }),
    fig(ground, {
      zones: 30,
      observed_zones: 30,
      observed_area_ha: 120,
      coverage_area_ha: 120,
      measurement: {
        unit: 'mm/year',
        zones: 30,
        median: -1.25,
        min: -4.5,
        max: 2,
        histogram: [
          { lower: -5, upper: 0, zones: 20 },
          { lower: 0, upper: 5, zones: 10 },
        ],
      },
    }),
    fig(veg2023, {
      zones: 100,
      observed_zones: 100,
      classes: [
        { label: 'Low (test)', zones: 10, share: 0.1 },
        { label: 'Middle (test)', zones: 60, share: 0.6 },
        { label: 'High (test)', zones: 30, share: 0.3 },
      ],
      measurement: { unit: 'NDVI', zones: 100, median: 0.42, min: 0, max: 0.9, histogram: [{ lower: 0, upper: 1, zones: 100 }] },
    }),
    fig(veg2024, {
      zones: 100,
      observed_zones: 100,
      classes: [
        { label: 'Middle (test)', zones: 75, share: 0.75 },
        { label: 'High (test)', zones: 25, share: 0.25 },
      ],
      measurement: { unit: 'NDVI', zones: 100, median: 0.37, min: 0, max: 0.9, histogram: [{ lower: 0, upper: 1, zones: 100 }] },
    }),
  ],
}
