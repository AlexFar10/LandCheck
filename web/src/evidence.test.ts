import { describe, expect, it } from 'vitest'
import { STATUS_LABEL, moduleTitle, pointStatus, statusMessage } from './evidence'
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
