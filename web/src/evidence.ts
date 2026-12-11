import type { CoverageStatus, Layer, ZonesResponse } from './types'

// PRD Section 10.3. The flood wording is verbatim. The other modules follow Section 8.2.
const OBSERVED: Record<string, (date: string) => string> = {
  flood_history: (date) => `Flooding observed on ${date}.`,
  flood_hazard_zone: (date) => `Official flood-hazard zone. Records updated ${date}.`,
  ground_stability: (date) => `Ground movement measured up to ${date}.`,
  land_use: (date) => `Land use observed on ${date}.`,
}

// Detection layers say whether something was seen, so inside their coverage an empty place means
// "not observed". A measurement layer without a value there has no data (LAYER_FORMAT Section 4).
const DETECTION = ['flood_history', 'flood_hazard_zone']

export const MODULES = [
  { hazardType: 'flood_history', title: 'Flood' },
  { hazardType: 'ground_stability', title: 'Ground stability' },
  { hazardType: 'land_use', title: 'Land use' },
]

export function statusMessage(hazardType: string, status: CoverageStatus, date: string): string {
  switch (status) {
    case 'observed':
      return (OBSERVED[hazardType] ?? ((d: string) => `Observed on ${d}.`))(date)
    case 'not_observed':
      return hazardType === 'flood_history'
        ? 'No flooding mapped in this acquisition. This does not mean the area is safe.'
        : 'Nothing mapped in this source. This does not mean the area is safe.'
    case 'no_coverage':
      return 'No data for this area. This does not mean the area is safe.'
    case 'not_assessed':
      return 'This layer has not been assessed here.'
  }
}

// A module without any layer (#120). A layer that is unavailable keeps statusMessage's wording.
export const MODULE_NOT_ASSESSED = 'This module has not been assessed here.'

/** What a layer says about a clicked point. The API decides coverage (PRD 12.5). */
export function pointStatus(layer: Layer, response: ZonesResponse): CoverageStatus {
  const zone = response.features.find((f) => f.properties.layer_id === layer.id)
  if (zone) return zone.properties.coverage_status
  const coverage = response.coverage.find((c) => c.layer_id === layer.id)
  if (!coverage) return 'not_assessed'
  if (coverage.status !== 'full') return 'no_coverage'
  return DETECTION.includes(layer.hazard_type) ? 'not_observed' : 'no_coverage'
}

/** The module a layer belongs to, for grouping layers and evidence by hazard. */
export function moduleTitle(hazardType: string): string {
  if (hazardType.startsWith('flood')) return 'Flood'
  return MODULES.find((module) => module.hazardType === hazardType)?.title ?? hazardType
}

/** The three modules in a fixed order, then any other hazard type the API serves. */
export function groupByModule(layers: Layer[]): { title: string; layers: Layer[] }[] {
  const titles = MODULES.map((module) => module.title)
  for (const layer of layers) {
    const title = moduleTitle(layer.hazard_type)
    if (!titles.includes(title)) titles.push(title)
  }
  return titles.map((title) => ({
    title,
    layers: layers.filter((layer) => moduleTitle(layer.hazard_type) === title),
  }))
}

/** Short labels for the four coverage states. They never say "safe" or "low risk". */
export const STATUS_LABEL: Record<CoverageStatus, string> = {
  observed: 'Observed',
  not_observed: 'Not observed',
  no_coverage: 'No data',
  not_assessed: 'Not assessed',
}

/** What each state means, for the badge's tooltip. Same meaning as the legend in the empty
 * evidence panel, and never "safe". */
export const STATUS_HELP: Record<CoverageStatus, string> = {
  observed: 'The source mapped or measured something here.',
  not_observed:
    "Inside the source's coverage, nothing was mapped in this acquisition. This does not mean the area is safe.",
  no_coverage: "Outside the source's coverage, so there is no data here. This does not mean the area is safe.",
  not_assessed: 'This layer is not available here.',
}
