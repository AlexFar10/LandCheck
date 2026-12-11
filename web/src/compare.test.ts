import { describe, expect, it } from 'vitest'
import { clampDivider, defaultPair, partnerFor, validPair, gripRoom } from './compare'
import type { Layer } from './types'

const layer = (id: string, hazard_type: string, method_version: string, observation_date: string) =>
  ({ id, hazard_type, method_version, observation_date, sample: false }) as Layer

const cemsDel = layer('cems_del', 'flood_history', 'cems-ingest-1', '2024-09-15')
const cemsFep = layer('cems_fep', 'flood_history', 'cems-ingest-1', '2024-09-14')
const s1Sep = layer('s1_2024', 'flood_history', 's1-flood-1', '2024-09-14')
const s1Oct = layer('s1_2016', 'flood_history', 's1-flood-1', '2016-10-14')
const egms = layer('egms', 'ground_movement', 'egms-1', '2025-01-01')
const all = [cemsFep, cemsDel, s1Sep, s1Oct, egms]

describe('compare pair', () => {
  it('puts a layer next to one from another source first, then the nearest date', () => {
    expect(partnerFor(cemsDel, all)?.id).toBe('s1_2024')
    expect(partnerFor(s1Oct, all)?.id).toBe('cems_fep')
  })

  it('never pairs layers of different hazards', () => {
    expect(partnerFor(egms, all)).toBeNull()
  })

  it('starts from the first layer on the map that has a partner', () => {
    expect(defaultPair(all, { cems_del: true })).toEqual({ left: 'cems_del', right: 's1_2024' })
    expect(defaultPair(all, { egms: true, s1_2016: true })).toEqual({ left: 's1_2016', right: 'cems_fep' })
    expect(defaultPair(all, {})).toEqual({ left: 'cems_fep', right: 's1_2024' })
    expect(defaultPair([cemsDel, egms], { cems_del: true })).toBeNull()
  })

  it('accepts a pair from a link only when both layers exist and differ', () => {
    expect(validPair(['cems_del', 's1_2024'], all)).toEqual({ left: 'cems_del', right: 's1_2024' })
    expect(validPair(['cems_del', 'gone'], all)).toBeNull()
    expect(validPair(['cems_del', 'cems_del'], all)).toBeNull()
    expect(validPair(undefined, all)).toBeNull()
  })

  it('keeps the divider on the map', () => {
    expect(clampDivider(-10)).toBe(5)
    expect(clampDivider(50.4)).toBe(50)
    expect(clampDivider(140)).toBe(95)
  })
})

describe('gripRoom (#158)', () => {
  it('puts the grip 24 px under the cards, and no lower than above the folded credits', () => {
    const room = gripRoom({ end: 112, folded: 112, height: 400 })
    expect(room.min).toBe(136)
    expect(room.max).toBe(400 - 48 - 8 - 16)
  })

  it('gives an open legend the room between the folded cards and the grip', () => {
    // The cards may end 24 px above the grip's lowest centre: 328 - 24 = 304.
    expect(gripRoom({ end: 266, folded: 112, height: 400 }).detailsMax).toBe(304 - 112 - 4)
  })

  it('keeps a row or two of the legend on a short map', () => {
    expect(gripRoom({ end: 266, folded: 112, height: 250 }).detailsMax).toBe(56)
  })
})
