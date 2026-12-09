// Mirrors the API contract in docs/PRD.md Section 12.
import type { Geometry, Feature, FeatureCollection } from 'geojson'

export interface Health {
  status: 'ok' | 'error'
  version: string
  git_commit: string
  dataset_id: string | null
  dataset_version: string | null
  sample: boolean | null
}

/** docs/LAYER_FORMAT.md, "Legend". Without coverage_status, an entry names a source class.
 * With it, it colours the zones that have no classification and that status. */
export interface LegendEntry {
  label: string
  color: string
  coverage_status?: 'observed' | 'not_observed'
}

/** A grid layer's full-resolution raster (PRD 12.10, 12.11). */
export interface RasterSource {
  /** For the PDF map. Takes ?bbox=west,south,east,north&width=&height=[&opacity=] and returns a
   * PNG in EPSG:3857. */
  url: string
  /** The source pixel size, stated under the map. */
  resolution_m: number
  /** Raster tiles for the live map, with {z}, {x} and {y}. Same zooms as the vector tiles. */
  tiles: string
  /** What each pixel class shows, for the PDF legend. It takes the colour of the legend entry
   * named by legend_label. */
  classes: { label: string; legend_label: string }[]
}

/** Where the map gets a layer's vector tiles (PRD 12.9). */
export interface TileSource {
  url: string
  source_layer: string
  minzoom: number
  maxzoom: number
}

export interface Layer {
  id: string
  title: string
  hazard_type: string
  default_visible: boolean
  observation_date: string
  sensor: string | null
  source_name: string
  source_url: string
  attribution: string
  meaning: string
  limitations: string[]
  legend: LegendEntry[]
  feature_count: number
  coverage: Geometry
  method_version: string
  dataset_version: string
  sample: boolean
  tiles: TileSource
  /** The analysis grid the zones are cells of. Null for layers that keep the source polygons. */
  grid_id: string | null
  /** null: draw the layer's cells. Optional so older fixtures need no change. */
  raster?: RasterSource | null
}

export interface LayersResponse {
  layers: Layer[]
}

export interface ApiErrorBody {
  error: { code: string; message: string; details: Record<string, unknown> }
}

// PRD Section 8.2 per-zone coverage, and 12.5 per-query coverage.
export type CoverageStatus = 'observed' | 'not_observed' | 'no_coverage' | 'not_assessed'
export type QueryCoverage = 'full' | 'partial' | 'none'

export interface ZoneProperties {
  layer_id: string
  hazard_type: string
  classification: string | null
  measurement: number | null
  unit: string | null
  observation_date: string
  source_name: string
  source_url: string
  coverage_status: CoverageStatus
  method_version: string
  dataset_version: string
  sample: boolean
}

// GET /api/v1/zones/{id} adds the layer's explanation to the zone.
export interface ZoneDetailProperties extends ZoneProperties {
  meaning: string
  limitations: string[]
  attribution: string
}

export type Zone = Feature<Geometry, ZoneProperties>
export type ZoneDetail = Feature<Geometry, ZoneDetailProperties>

export interface ZonesResponse extends FeatureCollection<Geometry, ZoneProperties> {
  coverage: { layer_id: string; status: QueryCoverage }[]
}

export type Evidence =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'loaded'; zone: ZoneDetail }
  | { status: 'point'; response: ZonesResponse }
  | { status: 'error' }

export interface Place {
  lng: number
  lat: number
}

/** What the user clicked: a mapped zone, or a place with no zone under it. */
export type Selection =
  | { kind: 'zone'; id: string; layerId: string }
  // label is the address found by address search. A click on the map has none.
  | { kind: 'point'; lng: number; lat: number; label?: string }

/** POST /api/v1/geocode (issue #70). */
export interface GeocodeResult {
  lng: number
  lat: number
  /** The address as the geocoder understood it. */
  label: string
  /** Whether the point is inside the coverage of at least one layer. */
  in_pilot: boolean
}

/** GET /api/v1/summary (PRD 12.14, #146): figures counted from the served dataset. */
export interface SummaryClass {
  label: string
  zones: number
  /** Of the layer's zones, 0 to 1. */
  share: number
}

export interface HistogramBin {
  lower: number
  /** The last bin includes its upper edge. */
  upper: number
  zones: number
}

export interface MeasurementSummary {
  unit: string
  zones: number
  median: number
  min: number
  max: number
  histogram: HistogramBin[]
}

export interface LayerSummary {
  layer_id: string
  title: string
  hazard_type: string
  observation_date: string
  source_name: string
  method_version: string
  dataset_version: string
  sample: boolean
  zones: number
  observed_zones: number
  not_observed_zones: number
  /** Hectares, measured in area_crs. */
  observed_area_ha: number
  coverage_area_ha: number
  area_crs: string
  classes: SummaryClass[]
  measurement: MeasurementSummary | null
}

export interface SummaryResponse {
  dataset_id: string
  dataset_version: string
  sample: boolean
  layers: LayerSummary[]
}
