import { describe, expect, it } from 'vitest'
import { STATUS_HELP, STATUS_LABEL, moduleTitle, pointStatus, statusHelp, statusLabel, statusMessage } from './evidence'
import type { CoverageStatus, Layer, QueryCoverage, ZonesResponse } from './types'

const layer = (hazard_type: string) => ({ id: 'l1', hazard_type }) as Layer
const response = (status: QueryCoverage | null, zone?: CoverageStatus) =>
  ({
    type: 'FeatureCollection',
    coverage: status ? [{ layer_id: 'l1', status }] : [],
    features: zone ? [{ properties: { layer_id: 'l1', coverage_status: zone } }] : [],
  }) as unknown as ZonesResponse

describe('pointStatus', () => {
  it.each([
    ['flood_history', 'full', 'not_observed'],
    ['flood_hazard_zone', 'full', 'not_observed'],
    // A measurement layer without a value has no data. It did not "observe nothing".
    ['ground_stability', 'full', 'no_coverage'],
    ['land_use', 'full', 'no_coverage'],
    ['flood_history', 'partial', 'no_coverage'],
    ['flood_history', 'none', 'no_coverage'],
  ] as const)('%s with %s coverage is %s', (hazard, coverage, expected) => {
    expect(pointStatus(layer(hazard), response(coverage))).toBe(expected)
  })

  it('uses the zone when there is one, and not_assessed when the layer is missing', () => {
    expect(pointStatus(layer('land_use'), response('full', 'observed'))).toBe('observed')
    expect(pointStatus(layer('flood_history'), response('full', 'not_observed'))).toBe('not_observed')
    expect(pointStatus(layer('flood_history'), response(null))).toBe('not_assessed')
  })
})

describe('statusMessage', () => {
  const hazards = ['flood_history', 'flood_hazard_zone', 'ground_stability', 'land_use', 'unknown']
  const statuses: CoverageStatus[] = ['observed', 'not_observed', 'no_coverage', 'not_assessed']

  it('names the right hazard', () => {
    expect(statusMessage('flood_history', 'observed', '2024-09-15')).toBe('Flooding observed on 2024-09-15.')
    expect(statusMessage('ground_stability', 'observed', '2025-11-25')).toBe('Ground movement measured up to 2025-11-25.')
    expect(statusMessage('land_use', 'observed', '2021-08-01')).toBe('Land use observed on 2021-08-01.')
    // The date is when ANAR's records were updated, not when the zone was mapped (review of #143).
    expect(statusMessage('flood_hazard_zone', 'observed', '2026-05-15')).toBe(
      'Official flood-hazard zone. Records updated 2026-05-15.',
    )
  })

  it('never presents a place as safe, low risk, or free of hazard', () => {
    for (const hazard of hazards)
      for (const status of statuses) {
        const text = statusMessage(hazard, status, '2024-09-15')
        expect(text.replaceAll('This does not mean the area is safe.', '')).not.toMatch(
          /\bsafe\b|low risk|no hazard|never flooded|\bstable\b/i,
        )
        if (hazard !== 'flood_history') expect(text).not.toMatch(/flooding/i)
      }
  })
})

describe('moduleTitle', () => {
  it('groups both flood hazard types under Flood and names the other modules', () => {
    expect(moduleTitle('flood_history')).toBe('Flood')
    expect(moduleTitle('flood_hazard_zone')).toBe('Flood')
    expect(moduleTitle('ground_stability')).toBe('Ground stability')
    expect(moduleTitle('land_use')).toBe('Land use')
    expect(moduleTitle('something_new')).toBe('something_new')
  })
})

describe('STATUS_LABEL', () => {
  it('names the four states without calling any of them safe or low risk', () => {
    expect(Object.values(STATUS_LABEL)).toEqual(['Observed', 'Not observed', 'No data', 'Not assessed'])
    expect(Object.values(STATUS_LABEL).join(' ')).not.toMatch(/safe|low risk|clear/i)
  })
})

describe('statusLabel and statusHelp (#161)', () => {
  it('words a modelled zone as in or outside the zone, never as observed', () => {
    expect(statusLabel('observed', 'flood_hazard_zone')).toBe('In modelled zone')
    expect(statusLabel('not_observed', 'flood_hazard_zone')).toBe('Outside modelled zone')
    expect(statusHelp('observed', 'flood_hazard_zone')).toMatch(/a model, not an observation/)
    expect(statusHelp('not_observed', 'flood_hazard_zone')).toMatch(/does not mean the area is safe/)
  })

  it('keeps No data and Not assessed as they are for a modelled zone', () => {
    expect(statusLabel('no_coverage', 'flood_hazard_zone')).toBe('No data')
    expect(statusLabel('not_assessed', 'flood_hazard_zone')).toBe('Not assessed')
  })

  it('leaves every other hazard type, and no hazard type, unchanged', () => {
    for (const hazard of ['flood_history', 'ground_stability', 'land_use', undefined]) {
      expect(statusLabel('observed', hazard)).toBe('Observed')
      expect(statusLabel('not_observed', hazard)).toBe('Not observed')
      expect(statusHelp('observed', hazard)).toBe(STATUS_HELP.observed)
    }
  })

  it('keeps the four labels of a modelled zone distinct and never safe', () => {
    const labels = (['observed', 'not_observed', 'no_coverage', 'not_assessed'] as const).map((s) =>
      statusLabel(s, 'flood_hazard_zone'),
    )
    expect(new Set(labels).size).toBe(4)
    expect(labels.join(' ')).not.toMatch(/safe|low risk|clear/i)
  })

  it('words the sentence for a place outside a modelled zone', () => {
    expect(statusMessage('flood_hazard_zone', 'not_observed', '2026-05-15')).toBe(
      'Outside the modelled zone in this source. This does not mean the area is safe.',
    )
  })
})
