import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LayerPanel } from './LayerPanel'
import type { Health, Layer } from './types'

const health: Health = {
  status: 'ok',
  version: '0.1.0',
  git_commit: 'abc',
  dataset_id: 'sample-fixture',
  dataset_version: 'fixture-0',
  sample: true,
}

const layer: Layer = {
  id: 'sample_flood_history_v0',
  title: 'SAMPLE DATA: flood extent placeholder (not real)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Land Check sample fixture (not real data)',
  source_url: 'https://example.org/fixture',
  attribution: 'Sample fixture',
  meaning: 'Placeholder polygons.',
  limitations: ['Sample data.'],
  legend: [{ label: 'Sample polygon', color: '#9333EA' }],
  feature_count: 2,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'fixture-0',
  dataset_version: 'fixture-0',
  sample: true,
  tiles: {
    url: '/api/v1/tiles/sample_flood_history_v0/{z}/{x}/{y}.mvt',
    source_layer: 'sample_flood_history_v0',
    minzoom: 8,
    maxzoom: 14,
  },
  grid_id: null,
}

// Toggle props for tests that are not about toggling.
const noToggle = { visible: {}, onToggle: () => {} }

describe('LayerPanel', () => {
  it('lists layers from the API with date and source link', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByText(layer.title)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: `Details: ${layer.title}` }))
    expect(screen.getByText('2000-01-01')).toBeVisible()
    expect(screen.getByRole('link', { name: layer.source_name })).toHaveAttribute(
      'href',
      layer.source_url,
    )
  })

  it('labels sample data clearly', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByRole('status')).toHaveTextContent('SAMPLE DATA')
    expect(screen.getByText('Sample')).toBeInTheDocument()
  })

  it('has no sample banner for a real dataset', () => {
    const real = { ...layer, sample: false, title: 'Flood extent' }
    render(
      <LayerPanel
        health={{ ...health, sample: false }}
        layers={[real]}
        error={null}
        {...noToggle}
      />,
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders null as "Not available", never 0', () => {
    render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByText('Not available')).toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('shows API errors instead of an empty list', () => {
    render(
      <LayerPanel
        health={null}
        layers={null}
        error="The dataset is not available."
        {...noToggle}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('The dataset is not available.')
    expect(screen.queryByText('Loading layers…')).not.toBeInTheDocument()
  })

  it('says whether each layer is the CEMS reference or our own analysis', () => {
    const cems = { ...layer, id: 'cems', title: 'CEMS', sample: false, method_version: 'cems-ingest-0.1' }
    const ours = { ...layer, id: 'ours', title: 'Ours', sample: false, method_version: 'egms-cells-0.1' }
    const anar = { ...layer, id: 'anar', title: 'ANAR', sample: false, method_version: 'anar-ingest-0.1' }
    render(<LayerPanel health={null} layers={[cems, ours, anar, layer]} error={null} {...noToggle} />)
    const [cemsItem, oursItem, anarItem, sampleItem] = screen.getAllByRole('listitem').filter((li) =>
      li.querySelector('[role="checkbox"]'),
    )
    expect(cemsItem).toHaveTextContent('CEMS reference')
    expect(oursItem).toHaveTextContent('Land Check analysis')
    expect(anarItem).toHaveTextContent('ANAR reference')
    expect(anarItem).not.toHaveTextContent('Land Check analysis')
    // Sample data is labelled as sample, never as a result of either kind.
    expect(sampleItem).toHaveTextContent('Sample')
    expect(sampleItem).not.toHaveTextContent(/CEMS reference|ANAR reference|Land Check analysis/)
  })

  describe('Source filter (#145)', () => {
    const cems = { ...layer, id: 'cems', title: 'CEMS', sample: false, method_version: 'cems-ingest-0.1' }
    const ours = { ...layer, id: 'ours', title: 'Ours', sample: false, method_version: 's1-flood-0.1' }
    const anar = { ...layer, id: 'anar', title: 'ANAR', sample: false, method_version: 'anar-ingest-0.1' }
    const ground = {
      ...layer,
      id: 'ground',
      title: 'Ground',
      hazard_type: 'ground_stability',
      sample: false,
      method_version: 'egms-cells-0.1',
    }

    it('shows the layers of one source, but keeps a switched-on layer of another (FR-04)', () => {
      render(
        <LayerPanel
          health={null}
          layers={[cems, ours, anar]}
          error={null}
          visible={{ ours: true }}
          onToggle={() => {}}
        />,
      )
      const filter = screen.getByRole('radiogroup', { name: 'Source' })
      expect(within(filter).getAllByRole('radio').map((r) => r.textContent)).toEqual([
        'All',
        'CEMS reference',
        'ANAR reference',
        'Land Check analysis',
      ])
      expect(within(filter).getByRole('radio', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
      fireEvent.click(within(filter).getByRole('radio', { name: 'CEMS reference' }))
      expect(screen.getByRole('checkbox', { name: 'CEMS' })).toBeInTheDocument()
      expect(screen.queryByRole('checkbox', { name: 'ANAR' })).not.toBeInTheDocument()
      // On the map, so it keeps its row and legend whatever the filter says.
      expect(screen.getByRole('checkbox', { name: 'Ours' })).toBeChecked()
      expect(screen.getByRole('list', { name: 'Legend: Ours' })).toBeInTheDocument()
      fireEvent.click(within(filter).getByRole('radio', { name: 'All' }))
      expect(screen.getByRole('checkbox', { name: 'ANAR' })).toBeInTheDocument()
    })

    it('says when a module has no layer from the chosen source', () => {
      render(<LayerPanel health={null} layers={[cems, ground]} error={null} {...noToggle} />)
      fireEvent.click(screen.getByRole('radio', { name: 'CEMS reference' }))
      expect(screen.getByText('No layer from this source.')).toBeInTheDocument()
      expect(screen.queryByRole('checkbox', { name: 'Ground' })).not.toBeInTheDocument()
    })

    it('is not offered when every layer comes from one source', () => {
      render(<LayerPanel health={health} layers={[layer]} error={null} {...noToggle} />)
      expect(screen.queryByRole('radiogroup', { name: 'Source' })).not.toBeInTheDocument()
    })
  })

  it('folds the layers card from its header when the app allows it (#145)', () => {
    const onFold = vi.fn()
    const { rerender } = render(<LayerPanel health={null} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.queryByRole('button', { name: 'Hide layers' })).not.toBeInTheDocument()
    rerender(<LayerPanel health={null} layers={[layer]} error={null} {...noToggle} onFold={onFold} />)
    fireEvent.click(screen.getByRole('button', { name: 'Hide layers' }))
    expect(onFold).toHaveBeenCalledTimes(1)
  })

  it('toggles a layer with its checkbox', () => {
    const onToggle = vi.fn()
    render(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        onToggle={onToggle}
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: layer.title })
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(onToggle).toHaveBeenCalledWith(layer.id, false)
  })

  it('groups layers by module and says which modules are not assessed', () => {
    render(<LayerPanel health={null} layers={[layer]} error={null} {...noToggle} />)
    expect(screen.getByRole('heading', { name: 'Flood' })).toBeInTheDocument()
    for (const module of ['Ground stability', 'Land use']) {
      const row = screen.getByRole('heading', { name: module }).parentElement!
      expect(row).toHaveTextContent('Not assessed')
    }
  })

  it('shows only the title and tag until the details are opened', () => {
    const other = { ...layer, id: 'other', title: 'Other layer', meaning: 'Other meaning.' }
    render(<LayerPanel health={null} layers={[layer, other]} error={null} {...noToggle} />)
    const first = screen.getByRole('button', { name: `Details: ${layer.title}` })
    const second = screen.getByRole('button', { name: `Details: ${other.title}` })
    for (const button of [first, second]) expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText(layer.meaning)).not.toBeVisible()
    expect(screen.getByText('Other meaning.')).not.toBeVisible()
    for (const method of screen.getAllByText('fixture-0 · dataset fixture-0', { selector: 'span' }))
      expect(method).not.toBeVisible()

    fireEvent.click(second)
    expect(second).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Other meaning.')).toBeVisible()
    expect(screen.getByText(layer.meaning)).not.toBeVisible()
    fireEvent.click(second)
    expect(screen.getByText('Other meaning.')).not.toBeVisible()
  })

  it('keeps a switched-on layer and its legend in a folded section (FR-04)', () => {
    const other = { ...layer, id: 'other', title: 'Other layer' }
    render(
      <LayerPanel
        health={null}
        layers={[layer, other]}
        error={null}
        visible={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.getByText('1 of 2 on')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Flood' }))
    expect(screen.getByRole('checkbox', { name: layer.title })).toBeChecked()
    expect(screen.getByRole('list', { name: `Legend: ${layer.title}` })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: other.title })).not.toBeInTheDocument()
  })

  it('folds a module section away and opens it again', () => {
    render(<LayerPanel health={null} layers={[layer]} error={null} {...noToggle} />)
    const fold = screen.getByRole('button', { name: 'Flood' })
    expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('checkbox', { name: layer.title })).toBeInTheDocument()
    fireEvent.click(fold)
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('checkbox', { name: layer.title })).not.toBeInTheDocument()
    fireEvent.click(fold)
    expect(screen.getByRole('checkbox', { name: layer.title })).toBeInTheDocument()
  })

  it('says when a visible layer is still loading its map data', () => {
    const { rerender } = render(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        loading={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.getByText('Loading map data…')).toBeInTheDocument()

    // Not for a hidden layer, and never alongside a failure.
    rerender(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{}}
        loading={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.queryByText('Loading map data…')).not.toBeInTheDocument()
    rerender(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        loading={{ [layer.id]: true }}
        failed={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.queryByText('Loading map data…')).not.toBeInTheDocument()
    expect(screen.getByText('This layer could not be loaded.')).toBeInTheDocument()
  })

  it('does not show a failed layer\'s legend, only its error', () => {
    render(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        failed={{ [layer.id]: true }}
        onToggle={() => {}}
      />,
    )
    expect(screen.getByText('This layer could not be loaded.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: `Legend: ${layer.title}` })).not.toBeInTheDocument()
  })

  describe('a product in several years', () => {
    const years = ['2018', '2019', '2020'].map(
      (year): Layer => ({
        ...layer,
        id: `ndvi_${year}`,
        title: `Summer vegetation (NDVI), ${year}`,
        hazard_type: 'land_use',
        observation_date: `${year}-07-01`,
        sample: false,
        default_visible: false,
      }),
    )

    it('shows one card with a year picker instead of one row per year', () => {
      render(<LayerPanel health={null} layers={years} error={null} {...noToggle} />)
      expect(screen.getAllByRole('checkbox')).toHaveLength(1)
      expect(screen.getByText('Summer vegetation (NDVI)')).toBeInTheDocument()
      const picker = screen.getByRole('radiogroup', { name: 'Year: Summer vegetation (NDVI)' })
      expect(picker).toHaveTextContent('201820192020')
      expect(screen.getByRole('radio', { name: '2020' })).toHaveAttribute('aria-checked', 'true')
    })

    it('switches on the picked year, and only that year', () => {
      const onToggle = vi.fn()
      const { rerender } = render(
        <LayerPanel health={null} layers={years} error={null} visible={{}} onToggle={onToggle} />,
      )
      fireEvent.click(screen.getByRole('radio', { name: '2018' }))
      expect(onToggle).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('checkbox'))
      expect(onToggle).toHaveBeenCalledWith('ndvi_2018', true)

      onToggle.mockClear()
      rerender(
        <LayerPanel health={null} layers={years} error={null} visible={{ ndvi_2018: true }} onToggle={onToggle} />,
      )
      expect(screen.getByText('1 of 1 on')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('radio', { name: '2019' }))
      expect(onToggle.mock.calls).toEqual([
        ['ndvi_2019', true],
        ['ndvi_2018', false],
      ])

      onToggle.mockClear()
      fireEvent.click(screen.getByRole('checkbox'))
      expect(onToggle.mock.calls).toEqual([['ndvi_2018', false]])
    })

    it("opens the picked year's details", () => {
      render(<LayerPanel health={null} layers={years} error={null} visible={{ ndvi_2019: true }} onToggle={() => {}} />)
      fireEvent.click(screen.getByRole('button', { name: 'Details: Summer vegetation (NDVI)' }))
      expect(screen.getByText('2019-07-01')).toBeVisible()
    })

    it('moves between years with the arrow keys', async () => {
      render(<LayerPanel health={null} layers={years} error={null} visible={{}} onToggle={() => {}} />)
      const last = screen.getByRole('radio', { name: '2020' })
      last.focus()
      fireEvent.keyDown(last, { key: 'ArrowLeft' })
      // Radix moves the focus on the next tick.
      await waitFor(() => expect(screen.getByRole('radio', { name: '2019' })).toHaveFocus())
      fireEvent.keyDown(document.activeElement as Element, { key: 'Home' })
      await waitFor(() => expect(screen.getByRole('radio', { name: '2018' })).toHaveFocus())
    })
  })

  it('scrolls to and flashes the layer switched on from the evidence panel', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const { rerender } = render(
      <LayerPanel health={health} layers={[layer]} error={null} visible={{}} onToggle={() => {}} />,
    )
    const card = screen.getByText(layer.title).closest('li') as HTMLElement
    expect(card).not.toHaveClass('flash')
    rerender(
      <LayerPanel
        health={health}
        layers={[layer]}
        error={null}
        visible={{ [layer.id]: true }}
        onToggle={() => {}}
        highlight={{ id: layer.id, n: 1 }}
      />,
    )
    expect(card).toHaveClass('flash')
    expect(scroll).toHaveBeenCalledTimes(1)
  })
})
