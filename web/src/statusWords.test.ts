import { describe, expect, it } from 'vitest'
import { EMPTY_STATUS_NOTE } from './copy'
import { MODELLED_ZONE, statusLabel } from './evidence'
import { TOUR_STEPS } from './tourSteps'
import type { CoverageStatus } from './types'

// The general texts list the status words by hand, so these tests tie them to `statusLabel`: a new
// word, such as a modelled zone's (#161), must reach them too.
const EMPTY: CoverageStatus[] = ['not_observed', 'no_coverage', 'not_assessed']
const ALL: CoverageStatus[] = ['observed', ...EMPTY]
const HAZARD_TYPES = [undefined, 'flood_history', MODELLED_ZONE]

describe('the general texts name every status word (#161)', () => {
  it('the note under the evidence names every empty status, the modelled zone\'s included', () => {
    for (const hazardType of HAZARD_TYPES)
      for (const status of EMPTY) expect(EMPTY_STATUS_NOTE).toContain(statusLabel(status, hazardType))
    expect(EMPTY_STATUS_NOTE).not.toContain('In modelled zone')
  })

  it('the guide step on the evidence names every status word', () => {
    const step = TOUR_STEPS.find((s) => s.title === 'Read the evidence')
    expect(step).toBeDefined()
    for (const hazardType of HAZARD_TYPES)
      for (const status of ALL) expect(step!.body).toContain(statusLabel(status, hazardType))
    expect(step!.body).toMatch(/Outside modelled zone and No data never mean the area is safe/)
  })
})
