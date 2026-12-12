import { MODULE_NOT_ASSESSED, groupByModule, moduleTitle, statusMessage } from './evidence'
import type { LayerEvidence } from './prepareReport'
import type { CoverageStatus, Layer } from './types'

// The words of the module's card in the evidence section (LC-34, #117).
export const SWITCHED_OFF_SUMMARY =
  "Not included: this module's layers were switched off for this report. This does not mean the area is safe."
export const NO_SCORE_NOTE =
  'Each layer is reported on its own. The report does not combine them into one score.'

export interface SummaryRow {
  key: string
  /** The module above the layer's title. Empty for a module row. */
  module: string
  title: string
  /** Null for a module the analyst switched off: the report says nothing about its data. */
  status: CoverageStatus | null
  /** The layer's hazard type, which words the status (`statusLabel`). */
  hazardType?: string
  sentence: string
  source: { method_version: string; sample: boolean } | null
}

/** One row per zone of each visible layer, or per layer without a zone there, in the evidence
 * panel's module order. A module without a visible layer gets one row, so none goes missing. The
 * sentences are the evidence panel's (PRD 10.3). No row is a score. */
export function summaryRows(evidence: LayerEvidence[], layers: Layer[]): SummaryRow[] {
  return groupByModule(layers).flatMap((group): SummaryRow[] => {
    const items = evidence.filter(({ layer }) => group.layers.includes(layer))
    if (items.length === 0) {
      const off = group.layers.length > 0
      return [
        {
          key: `module:${group.title}`,
          module: '',
          title: group.title,
          status: off ? null : 'not_assessed',
          sentence: off ? SWITCHED_OFF_SUMMARY : MODULE_NOT_ASSESSED,
          source: null,
        },
      ]
    }
    return items.flatMap(({ layer, zones, status }): SummaryRow[] =>
      zones.length === 0
        ? [
            {
              key: layer.id,
              module: moduleTitle(layer.hazard_type),
              title: layer.title,
              status,
              hazardType: layer.hazard_type,
              sentence: statusMessage(layer.hazard_type, status, layer.observation_date),
              source: layer,
            },
          ]
        : zones.map(({ id, properties: p }) => ({
            key: `${layer.id}:${String(id)}`,
            module: moduleTitle(p.hazard_type),
            title: layer.title,
            status: p.coverage_status,
            hazardType: p.hazard_type,
            sentence: statusMessage(p.hazard_type, p.coverage_status, p.observation_date),
            source: p,
          })),
    )
  })
}
