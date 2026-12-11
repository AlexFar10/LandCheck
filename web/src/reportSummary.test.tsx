/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Summary } from './ExportReport'
import type { LayerEvidence } from './prepareReport'
import { SWITCHED_OFF_SUMMARY, summaryRows } from './reportSummary'
import type { Layer, ZoneDetail } from './types'

// Invented test data, only the fields the summary reads.
const layer = (id: string, hazard_type: string, method_version = 'test-0') =>
  ({
    id,
    title: `Layer ${id}`,
    hazard_type,
    observation_date: '2024-09-15',
    method_version,
    sample: false,
  }) as Layer

const zone = (id: string, of: Layer, coverage_status: 'observed' | 'not_observed') =>
  ({
    id,
    properties: {
      layer_id: of.id,
      hazard_type: of.hazard_type,
      coverage_status,
      observation_date: '2024-09-14',
      method_version: of.method_version,
      sample: false,
    },
  }) as unknown as ZoneDetail

const evidence = (of: Layer, zones: ZoneDetail[], status: LayerEvidence['status']): LayerEvidence => ({
  layer: of,
  zones,
  status,
  unclassified: false,
})

describe('the report summary (#151)', () => {
  const cems = layer('cems', 'flood_history', 'cems-ingest-0.1')
  const s1 = layer('s1', 'flood_history')
  const ground = layer('ground', 'ground_stability')

  it('has a row per zone, a row per layer without a zone, and a row per module without evidence', () => {
    const rows = summaryRows(
      [
        evidence(cems, [zone('a', cems, 'observed'), zone('b', cems, 'not_observed')], 'observed'),
        evidence(s1, [], 'no_coverage'),
      ],
      [cems, s1, ground],
    )
    expect(rows.map(({ module, title, status, sentence }) => [module, title, status, sentence])).toEqual([
      ['Flood', 'Layer cems', 'observed', 'Flooding observed on 2024-09-14.'],
      [
        'Flood',
        'Layer cems',
        'not_observed',
        'No flooding mapped in this acquisition. This does not mean the area is safe.',
      ],
      ['Flood', 'Layer s1', 'no_coverage', 'No data for this area. This does not mean the area is safe.'],
      // Ground stability has a layer, but it is off: the report says nothing about its data.
      ['', 'Ground stability', null, SWITCHED_OFF_SUMMARY],
      // Land use has no layer at all.
      ['', 'Land use', 'not_assessed', 'This module has not been assessed here.'],
    ])
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length)
  })

  it("takes each row's source from its zone, or from the layer without a zone", () => {
    const rows = summaryRows(
      [evidence(cems, [zone('a', cems, 'observed')], 'observed'), evidence(s1, [], 'not_observed')],
      [cems, s1],
    )
    expect(rows.map((row) => row.source?.method_version)).toEqual(['cems-ingest-0.1', 'test-0', undefined, undefined])
  })

  it('never says safe without saying the opposite', () => {
    const rows = summaryRows([evidence(s1, [], 'not_observed')], [cems, s1, ground])
    for (const { sentence } of rows) {
      expect(sentence).not.toMatch(/low risk/i)
      if (/safe/i.test(sentence)) expect(sentence).toMatch(/does not mean the area is safe/)
    }
  })
})

describe('the printed page (#151)', () => {
  // Read from disk, because Vitest does not load CSS into tests. Tests run from web/.
  const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8')
  const print = css.slice(css.indexOf('@media print'))

  it('pads the report at the sides, so it keeps a margin when the print settings have none', () => {
    expect(print).toMatch(/\.print-report \{\s*padding-inline: \d+mm;/)
  })

  it('numbers the pages and keeps table rows whole', () => {
    expect(css).toMatch(/@bottom-right \{\s*content: 'Page ' counter\(page\) ' of ' counter\(pages\);/)
    expect(print).toMatch(/:is\([^)]*\btr\b[^)]*\) \{\s*break-inside: avoid;/)
  })
})

describe('the report words a modelled zone (#161)', () => {
  const anar = layer('anar', 'flood_hazard_zone', 'anar-0')
  const cems = layer('cems', 'flood_history')

  it('carries the hazard type of each row, from its zone or its layer', () => {
    const rows = summaryRows(
      [evidence(anar, [zone('a', anar, 'observed')], 'observed'), evidence(cems, [], 'not_observed')],
      [anar, cems],
    )
    expect(rows.slice(0, 2).map((row) => [row.title, row.hazardType])).toEqual([
      ['Layer anar', 'flood_hazard_zone'],
      ['Layer cems', 'flood_history'],
    ])
  })

  it('prints "In modelled zone" and "Outside modelled zone" in the summary table', () => {
    const inside = evidence(anar, [zone('a', anar, 'observed')], 'observed')
    const outside = evidence(anar, [], 'not_observed')
    const { unmount } = render(
      <TooltipProvider>
        <Summary evidence={[inside, evidence(cems, [zone('c', cems, 'observed')], 'observed')]} layers={[anar, cems]} />
      </TooltipProvider>,
    )
    const table = screen.getByRole('table', { name: 'Summary by layer' })
    expect(within(table).getByText('In modelled zone')).toBeInTheDocument()
    expect(within(table).getByText('Observed')).toBeInTheDocument()
    unmount()
    render(
      <TooltipProvider>
        <Summary evidence={[outside]} layers={[anar]} />
      </TooltipProvider>,
    )
    expect(screen.getByText('Outside modelled zone')).toBeInTheDocument()
    expect(screen.queryByText('Not observed')).not.toBeInTheDocument()
  })
})
