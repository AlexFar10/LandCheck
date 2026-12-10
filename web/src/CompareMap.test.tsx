import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CompareMap } from './CompareMap'
import { CREDITS_SHOWN_MS } from './credits'
import type { Layer } from './types'

// MapLibre needs WebGL. The stand-in shows which layers each map draws and what it was given.
vi.mock('./MapView', () => ({
  MapView: ({
    layers,
    visible,
    attribution,
    controls,
    onSelectPoint,
  }: {
    layers: Layer[]
    visible: Record<string, boolean>
    attribution?: false | string
    controls?: boolean
    onSelectPoint: (lng: number, lat: number) => void
  }) => (
    <div
      data-testid="map"
      data-layers={layers.map((l) => l.id).join(',')}
      data-visible={Object.keys(visible).filter((id) => visible[id]).join(',')}
      data-attribution={String(attribution)}
      data-controls={String(controls)}
    >
      <button type="button" onClick={() => onSelectPoint(27.8, 45.6)}>
        Click {layers[0]?.id}
      </button>
    </div>
  ),
}))

const layer = (id: string, title: string, method_version: string, attribution: string) =>
  ({
    id,
    title,
    hazard_type: 'flood_history',
    method_version,
    sample: false,
    source_name: `${title} source`,
    attribution,
    observation_date: '2024-09-14',
    legend: [{ label: `${title} mapped`, color: '#1d4ed8' }],
    grid_id: null,
  }) as Layer

const cems = layer('cems', 'Flood extent, delineation', 'cems-ingest-1', 'Copernicus EMS credit')
const s1 = layer('s1', 'Flood extent, Land Check Sentinel-1', 's1-flood-1', 'Land Check S1 credit')
const fep = layer('fep', 'Flood extent, first estimate', 'cems-ingest-1', 'CEMS FEP credit')

function setup(overrides: Partial<Parameters<typeof CompareMap>[0]> = {}) {
  const props = {
    layers: [cems, s1, fep],
    pair: { left: 'cems', right: 's1' },
    onPair: vi.fn(),
    onClose: vi.fn(),
    selectedId: null,
    point: null,
    flyTo: null,
    startCamera: () => null,
    onCamera: vi.fn(),
    onSelect: vi.fn(),
    onSelectPoint: vi.fn(),
    onLayerError: vi.fn(),
    onLayerLoading: vi.fn(),
    loadingTitles: [],
    ...overrides,
  }
  render(<CompareMap {...props} />)
  return props
}

describe('CompareMap', () => {
  it('draws one layer on each side, with no credits or buttons cut by the divider', () => {
    setup()
    const [left, right] = screen.getAllByTestId('map')
    expect(left).toHaveAttribute('data-layers', 'cems')
    expect(left).toHaveAttribute('data-visible', 'cems')
    expect(right).toHaveAttribute('data-layers', 's1')
    for (const map of [left, right]) {
      expect(map).toHaveAttribute('data-attribution', 'false')
      expect(map).toHaveAttribute('data-controls', 'false')
    }
    expect(screen.getByText(/Left: Copernicus EMS credit \| Right: Land Check S1 credit/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeInTheDocument()
  })

  it("names each side's layer and source, and cannot pick the other side's layer", () => {
    const props = setup()
    const leftPicker = screen.getByLabelText('Left')
    expect(leftPicker).toHaveValue('cems')
    expect(within(leftPicker).getByRole('option', { name: s1.title })).toBeDisabled()
    expect(screen.getByText('CEMS reference')).toBeInTheDocument()
    expect(screen.getByText('Land Check analysis')).toBeInTheDocument()
    expect(screen.getByText(`${s1.title} source`)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Right'), { target: { value: 'fep' } })
    expect(props.onPair).toHaveBeenCalledWith({ left: 'cems', right: 'fep' })
  })

  it("shows the legend of both compared layers, whatever the sidebar has on (FR-04)", () => {
    setup()
    expect(screen.getByRole('list', { name: 'Legend: Flood extent, delineation' })).toHaveTextContent(
      'Flood extent, delineation mapped',
    )
    expect(
      screen.getByRole('list', { name: 'Legend: Flood extent, Land Check Sentinel-1' }),
    ).toHaveTextContent('Flood extent, Land Check Sentinel-1 mapped')
  })

  it('folds each picker to one row on a phone, with its tag and legend a tap away (#144)', () => {
    setup()
    for (const [side, title, tag] of [
      ['left', cems.title, 'CEMS reference'],
      ['right', s1.title, 'Land Check analysis'],
    ] as const) {
      const toggle = screen.getByRole('button', { name: `Legend of the ${side} layer` })
      // Only on a phone: on a wide screen the tag and the legend always show, as before.
      expect(toggle).toHaveClass('min-[901px]:hidden')
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      const details = document.getElementById(toggle.getAttribute('aria-controls')!)!
      expect(details).toHaveClass('max-[900px]:hidden')
      expect(within(details).getByText(tag)).toBeInTheDocument()
      expect(within(details).getByRole('list', { name: `Legend: ${title}` })).toBeInTheDocument()
      fireEvent.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(details).not.toHaveClass('max-[900px]:hidden')
      fireEvent.click(toggle)
      expect(details).toHaveClass('max-[900px]:hidden')
    }
    // The divider's grip is never under a folded card: the cards hold only the layer lists.
    expect(screen.getByLabelText('Left')).toHaveValue('cems')
    expect(screen.getByLabelText('Right')).toHaveValue('s1')
  })

  it('shows the credits first on a phone, then folds them behind an "i" button (#144)', () => {
    vi.useFakeTimers()
    try {
      setup()
      const button = screen.getByRole('button', { name: 'Map credits' })
      // Only on a phone: on a wide screen the credits always show, as before.
      expect(button).toHaveClass('min-[901px]:hidden')
      const credits = document.getElementById(button.getAttribute('aria-controls')!)!
      const shown = () => !credits.classList.contains('max-[900px]:hidden')
      // The same text as on a wide screen: the basemap and both layers (FR-20).
      expect(credits).toHaveTextContent(
        '© OpenStreetMap contributors | Left: Copernicus EMS credit | Right: Land Check S1 credit',
      )
      // Seen without a tap, then folded after five seconds (OSMF attribution guidelines).
      expect(shown()).toBe(true)
      expect(button).toHaveAttribute('aria-expanded', 'true')
      act(() => vi.advanceTimersByTime(CREDITS_SHOWN_MS - 1))
      expect(shown()).toBe(true)
      act(() => vi.advanceTimersByTime(1))
      expect(shown()).toBe(false)
      expect(button).toHaveAttribute('aria-expanded', 'false')

      // The button opens them again, with no timer folding them, and folds them.
      fireEvent.click(button)
      expect(shown()).toBe(true)
      act(() => vi.advanceTimersByTime(CREDITS_SHOWN_MS * 2))
      expect(shown()).toBe(true)
      fireEvent.click(button)
      expect(shown()).toBe(false)

      // Touching either map folds them, as dragging or zooming the map does.
      fireEvent.click(button)
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Click s1' }))
      expect(shown()).toBe(false)
      fireEvent.click(button)
      fireEvent.wheel(screen.getByRole('button', { name: 'Click cems' }))
      expect(shown()).toBe(false)

    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the credits again for five seconds when a side changes (#144)', () => {
    vi.useFakeTimers()
    try {
      const props = setup()
      const credits = () =>
        document.getElementById(screen.getByRole('button', { name: 'Map credits' }).getAttribute('aria-controls')!)!
      act(() => vi.advanceTimersByTime(CREDITS_SHOWN_MS))
      expect(credits()).toHaveClass('max-[900px]:hidden')
      cleanup()
      const { rerender } = render(<CompareMap {...props} />)
      act(() => vi.advanceTimersByTime(CREDITS_SHOWN_MS))
      expect(credits()).toHaveClass('max-[900px]:hidden')
      rerender(<CompareMap {...props} pair={{ left: 'cems', right: 'fep' }} />)
      expect(credits()).not.toHaveClass('max-[900px]:hidden')
      expect(credits()).toHaveTextContent('Right: CEMS FEP credit')
      act(() => vi.advanceTimersByTime(CREDITS_SHOWN_MS))
      expect(credits()).toHaveClass('max-[900px]:hidden')
    } finally {
      vi.useRealTimers()
    }
  })

  it('moves the divider with the arrow keys, Home and End, inside the map', () => {
    setup()
    const divider = screen.getByRole('separator', { name: 'Divider between the two layers' })
    expect(divider).toHaveAttribute('aria-valuenow', '50')
    fireEvent.keyDown(divider, { key: 'ArrowLeft' })
    expect(divider).toHaveAttribute('aria-valuenow', '45')
    fireEvent.keyDown(divider, { key: 'ArrowRight', shiftKey: true })
    expect(divider).toHaveAttribute('aria-valuenow', '65')
    fireEvent.keyDown(divider, { key: 'Home' })
    expect(divider).toHaveAttribute('aria-valuenow', '5')
    fireEvent.keyDown(divider, { key: 'End' })
    expect(divider).toHaveAttribute('aria-valuenow', '95')
    expect(divider).toHaveAttribute('aria-valuetext', '95% shows Flood extent, delineation')
  })

  it('follows a drag of the divider', () => {
    setup()
    const box = screen.getByTestId('compare')
    box.getBoundingClientRect = () => ({ left: 100, width: 800, top: 0, height: 600, right: 900, bottom: 600, x: 100, y: 0, toJSON: () => ({}) })
    const divider = screen.getByRole('separator')
    fireEvent.pointerDown(divider, { clientX: 500, pointerId: 1 })
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 })
    expect(divider).toHaveAttribute('aria-valuenow', '25')
    fireEvent.pointerUp(divider, { pointerId: 1 })
    fireEvent.pointerMove(divider, { clientX: 700, pointerId: 1 })
    expect(divider).toHaveAttribute('aria-valuenow', '25')
  })

  it('opens the evidence from either side and closes', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Click s1' }))
    expect(props.onSelectPoint).toHaveBeenCalledWith(27.8, 45.6)
    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }))
    expect(props.onClose).toHaveBeenCalled()
  })
})
