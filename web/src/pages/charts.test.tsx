import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { BarList, Columns, SegmentedBar } from './charts'
import { formatShare, inkOn, niceCeiling } from './chartMath'

const wrap = (ui: React.ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>)

describe('chart helpers (#146)', () => {
  it('rounds an axis top up to 1, 2, 2.5 or 5 times a power of ten', () => {
    expect(niceCeiling(0)).toBe(0)
    expect(niceCeiling(0.624)).toBe(1)
    expect(niceCeiling(1150)).toBe(2000)
    expect(niceCeiling(2000)).toBe(2000)
    expect(niceCeiling(21)).toBe(25)
    expect(niceCeiling(4.2)).toBe(5)
  })

  it('prints a share to the nearest percent, and one decimal under 1 %', () => {
    expect(formatShare(0.5928)).toBe('59%')
    expect(formatShare(0.004)).toBe('0.4%')
    expect(formatShare(0)).toBe('0%')
    expect(formatShare(1)).toBe('100%')
  })

  it('writes in near-black on a light fill and white on a dark one', () => {
    expect(inkOn('#DFC27D')).toBe('#0f172a')
    expect(inkOn('#A6611A')).toBe('#ffffff')
    expect(inkOn('#018571')).toBe('#ffffff')
  })
})

describe('charts (#146)', () => {
  it('gives every bar its value in text and a name a screen reader can read', () => {
    wrap(
      <BarList
        label="Areas"
        color="#1d4ed8"
        marks={[
          { key: 'a', label: 'First (test)', value: 100, valueText: '100.0 ha' },
          { key: 'b', label: 'Second (test)', value: 50, valueText: '50.0 ha', color: '#0e7490' },
        ]}
      />,
    )
    const list = screen.getByRole('list', { name: 'Areas' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'First (test)100.0 ha',
      'Second (test)50.0 ha',
    ])
    expect(screen.getByLabelText('Second (test): 50.0 ha')).toHaveStyle({ backgroundColor: '#0e7490' })
  })

  it('draws columns from a zero baseline on a round axis', () => {
    wrap(
      <Columns
        label="Cells"
        axis="Cells per band"
        color="#8b7355"
        marks={[
          { key: '1', label: '-5', value: 20, valueText: '20 cells' },
          { key: '2', label: '0', value: 10, valueText: '10 cells' },
        ]}
      />,
    )
    const first = screen.getByLabelText('-5: 20 cells')
    expect([first.style.bottom, first.style.height]).toEqual(['0%', '100%'])
    expect(screen.getByLabelText('0: 10 cells').style.height).toBe('50%')
    expect(screen.getByText('Cells per band')).toBeInTheDocument()
  })

  it('hangs a negative value under the baseline, so it never reads as zero', () => {
    wrap(
      <Columns
        label="Medians"
        axis="Median"
        color="#334155"
        marks={[
          { key: 'a', label: '2023', value: 0.4, valueText: '0.4' },
          { key: 'b', label: '2024', value: -0.1, valueText: '-0.1' },
        ]}
      />,
    )
    // The axis runs from -0.1 to 0.5, so zero sits at a sixth of its height.
    const up = screen.getByLabelText('2023: 0.4')
    const down = screen.getByLabelText('2024: -0.1')
    expect(parseFloat(up.style.bottom)).toBeCloseTo(100 / 6)
    expect(parseFloat(up.style.height)).toBeCloseTo((0.4 / 0.6) * 100)
    expect(parseFloat(down.style.bottom)).toBeCloseTo(0)
    expect(parseFloat(down.style.height)).toBeCloseTo(100 / 6)
  })

  it('splits a whole into its parts, draws nothing for an empty part and prints a share only where it fits', () => {
    wrap(
      <SegmentedBar
        label="Summer 2024"
        parts={[
          { key: 'a', label: 'Low', share: 0, color: '#A6611A' },
          { key: 'b', label: 'Middle', share: 0.95, color: '#DFC27D' },
          { key: 'c', label: 'High', share: 0.05, color: '#018571' },
        ]}
      />,
    )
    const bar = screen.getByRole('group', { name: 'Summer 2024' })
    expect(within(bar).queryByLabelText(/^Low/)).not.toBeInTheDocument()
    expect(within(bar).getByLabelText('Middle: 95%')).toHaveTextContent('95%')
    expect(within(bar).getByLabelText('High: 5%')).toHaveTextContent('')
  })
})
