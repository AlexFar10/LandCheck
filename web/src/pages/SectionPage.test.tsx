import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { DISCLAIMER, SAMPLE_BANNER } from '../copy'
import type { Page } from '../viewLink'
import { SectionPage, type SummaryState } from './SectionPage'
import { isEgmsCellMedian } from './data'
import { floodGrid, floodMapped, ground, hazardZone, layers, summary, veg2023, veg2024 } from './fixture'

function show(page: Page, over: { summary?: SummaryState; layers?: typeof layers | null; layersError?: string } = {}) {
  const onPage = vi.fn()
  const onRetry = vi.fn()
  const { unmount } = render(
    <TooltipProvider>
      <SectionPage
        page={page}
        layers={over.layers === undefined ? layers : over.layers}
        layersError={over.layersError ?? null}
        summary={over.summary ?? { status: 'loaded', summary }}
        onRetry={onRetry}
        onPage={onPage}
      />
    </TooltipProvider>,
  )
  return { onPage, onRetry, unmount, main: screen.getByRole('main') }
}

const card = (name: string) => screen.getByRole('region', { name })

describe('SectionPage (#146)', () => {
  it('shows one card per module on the Overview, each opening its page', () => {
    const { onPage, main } = show('overview')
    expect(within(main).getByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument()
    expect(main).toHaveTextContent('dataset v0')
    for (const [name, page] of [
      ['Flood', 'flood'],
      ['Ground stability', 'ground'],
      ['Summer vegetation', 'vegetation'],
      ['Sources and method', 'sources'],
    ]) {
      fireEvent.click(within(card(name)).getByRole('button', { name: `Open ${name}` }))
      expect(onPage).toHaveBeenLastCalledWith(page)
    }
    expect(main).toHaveTextContent(DISCLAIMER)
  })

  it('prints the figures from the summary: hectares for mapped areas, cells for a grid', () => {
    show('overview')
    const flood = card('Flood')
    expect(flood).toHaveTextContent('12 mapped areas · 345.6 ha')
    expect(flood).toHaveTextContent('40 of 1,000 cells with a value')
    expect(flood).toHaveTextContent('3 mapped areas · 7,890.1 ha')
    // The grid layer's cell area (160 ha in the fixture) is never printed as a flood area.
    expect(flood).not.toHaveTextContent('160')
    const groundCard = card('Ground stability')
    expect(groundCard).toHaveTextContent('-1.25 mm/year')
    expect(groundCard).toHaveTextContent('Median of 30 cells, from -4.5 mm/year to 2 mm/year')
    expect(groundCard).toHaveTextContent('no stability class')
    expect(card('Sources and method')).toHaveTextContent('6 layers from 1 sources')
  })

  it('lists flood observations oldest first, and keeps the grid map out of the hectare chart', () => {
    show('flood')
    const extent = card('Mapped flood extent per observation')
    const bars = within(extent).getByRole('list', { name: 'Mapped flood extent per observation' })
    expect(within(bars).getAllByRole('listitem')).toHaveLength(1)
    expect(bars).toHaveTextContent(`${floodMapped.title}CEMS reference345.6 ha`)
    expect(extent).toHaveTextContent('measured in EPSG:32635')
    const grid = card('Flood maps on the grid')
    expect(grid).toHaveTextContent(floodGrid.title)
    expect(grid).toHaveTextContent('40 of 1,000 cells with water mapped · median of those cells 12.5 %')
    expect(grid).not.toHaveTextContent(/\d ha\b/)
    expect(card('Official flood-hazard zones')).toHaveTextContent(`${hazardZone.title}ANAR reference7,890.1 ha in 3 mapped areas`)
    // What each status means, including that none of them means safe.
    expect(card('How to read a place')).toHaveTextContent('None of these means the area is safe.')
  })

  it('shows ground movement as measured values, with the bands in a table', () => {
    show('ground')
    const section = card(ground.title)
    expect(within(section).getByText('Median').nextSibling).toHaveTextContent('-1.25 mm/year')
    expect(within(section).getByText('Cells with a value').nextSibling).toHaveTextContent('30')
    expect(within(section).getByText('Range').nextSibling).toHaveTextContent('-4.5 mm/year to 2 mm/year')
    expect(within(section).getByLabelText('-5: 20 cells')).toBeInTheDocument()
    fireEvent.click(within(section).getByRole('button', { name: 'Show as a table' }))
    const rows = within(within(section).getByRole('table')).getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual(['Band (mm/year)Cells', '-5 to 020', '0 to 510'])
    expect(section).not.toHaveTextContent(/\b(low|medium|high)\b/i)
  })

  it('says the ground values are the median per 200 m cell of the EGMS points, not as EGMS publishes them (#160)', () => {
    const { unmount } = show('ground')
    const text = card(ground.title).textContent ?? ''
    expect(text).toContain("Each value is Land Check's median per 200 m cell of the EGMS Ortho 100 m points, not a value EGMS publishes.")
    expect(text).toContain('No stability class or threshold is applied')
    expect(text).not.toMatch(/as the source publishes/i)
    unmount()
    // The Overview's ground card says the same in short.
    show('overview')
    expect(card('Ground stability')).toHaveTextContent("Each cell holds Land Check's median of the EGMS Ortho points in it")
  })

  it('names the EGMS cell median only for a layer made with that method (#160)', () => {
    expect(isEgmsCellMedian(ground)).toBe(true)
    expect(isEgmsCellMedian({ ...ground, method_version: 'other-ground-0.1' })).toBe(false)
    const other = { ...ground, method_version: 'other-ground-0.1' }
    const { main } = show('ground', { layers: layers.map((l) => (l.id === ground.id ? other : l)) })
    expect(main).not.toHaveTextContent('EGMS')
    expect(main).toHaveTextContent('No stability class or threshold is applied')
  })

  it('does not put the EGMS sentence on the vegetation or flood pages (#160)', () => {
    for (const page of ['vegetation', 'flood'] as const) {
      const { unmount, main } = show(page)
      expect(main).not.toHaveTextContent('EGMS')
      unmount()
    }
  })

  it('shows each summer as class shares in the legend colours, and the median per summer', () => {
    show('vegetation')
    const shares = card('Share of cells per class, each summer')
    const legend = within(shares).getByRole('list', { name: 'Legend' })
    expect(within(legend).getAllByRole('listitem').map((li) => li.textContent)).toEqual(veg2023.legend.map((e) => e.label))
    const y2024 = within(shares).getByRole('group', { name: 'Summer 2024' })
    // A class with no cells that summer draws nothing.
    expect(within(y2024).queryByLabelText(/^Low \(test\)/)).not.toBeInTheDocument()
    expect(within(y2024).getByLabelText('Middle (test): 75%')).toHaveStyle({ backgroundColor: '#DFC27D' })
    fireEvent.click(within(shares).getByRole('button', { name: 'Show as a table' }))
    const rows = within(within(shares).getByRole('table')).getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual([
      'SummerLow (test)Middle (test)High (test)',
      '202310%60%30%',
      '20240%75%25%',
    ])
    const medians = card('Median NDVI per summer')
    expect(within(medians).getByLabelText('2023: 0.42 NDVI')).toBeInTheDocument()
    expect(within(medians).getByLabelText('2024: 0.37 NDVI')).toBeInTheDocument()
    expect(card('What it shows and its limits')).toHaveTextContent(veg2024.title)
  })

  it('says a module is not assessed when no layer serves it, never zero or empty', () => {
    show('overview', { layers: [floodMapped] })
    expect(card('Ground stability')).toHaveTextContent('Not assessed')
    expect(card('Ground stability')).toHaveTextContent('No ground stability layer is served, so it is not assessed.')
    expect(card('Summer vegetation')).toHaveTextContent('Not assessed')
    expect(card('Ground stability')).not.toHaveTextContent(/\b0\b/)
  })

  it('says the figures are loading while it waits for them', () => {
    show('flood', { summary: { status: 'loading' } })
    expect(screen.getByText('Loading the figures…')).toBeInTheDocument()
  })

  it('offers to try again when the summary fails', () => {
    const { onRetry } = show('ground', { summary: { status: 'error', message: 'The summary of the dataset is not available.' } })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The summary of the dataset is not available.')
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows Sources and method from the layers alone, without waiting for the figures', () => {
    show('sources', { summary: { status: 'error', message: 'unavailable' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(card('House rules')).toHaveTextContent('No data is never low risk.')
    // The house rules name a modelled zone's two words too (#161).
    expect(card('House rules')).toHaveTextContent(/and so are In modelled zone and Outside modelled zone/)
    expect(screen.getByRole('region', { name: floodMapped.title })).toHaveTextContent(floodMapped.attribution)
  })

  it('labels sample data on every page', () => {
    show('overview', { summary: { status: 'loaded', summary: { ...summary, sample: true } } })
    expect(screen.getByRole('status')).toHaveTextContent(SAMPLE_BANNER)
  })

  it('never calls an area safe or low risk, and shows no combined score', () => {
    for (const page of ['overview', 'flood', 'ground', 'vegetation'] as const) {
      const { main, unmount } = show(page)
      const text = main.textContent ?? ''
      // The only "safe" is the status guide's "None of these means the area is safe."
      expect(text.replace('None of these means the area is safe.', '')).not.toMatch(/\bsafe\b|low risk|score/i)
      unmount()
    }
  })
})

describe('the Flood page words a modelled zone (#161)', () => {
  it('explains "In modelled zone" and "Outside modelled zone" next to the four statuses', () => {
    show('flood')
    const guide = card('How to read a place')
    expect(within(guide).getByText('In modelled zone')).toBeInTheDocument()
    expect(within(guide).getByText('Outside modelled zone')).toBeInTheDocument()
    expect(within(guide).getByText('Observed')).toBeInTheDocument()
  })

  it('leaves them out when no such layer is served', () => {
    show('flood', { layers: layers.filter((l) => l.hazard_type !== 'flood_hazard_zone') })
    expect(within(card('How to read a place')).queryByText('In modelled zone')).not.toBeInTheDocument()
  })
})
