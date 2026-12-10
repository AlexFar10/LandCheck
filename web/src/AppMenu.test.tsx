import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppMenu, type AppMenuProps } from './AppMenu'
import { MENU_COPY } from './copy'
import type { Layer } from './types'

const layer: Layer = {
  id: 'test_layer',
  title: 'Test layer (not real)',
  hazard_type: 'flood_history',
  default_visible: true,
  observation_date: '2000-01-01',
  sensor: null,
  source_name: 'Test source (not real)',
  source_url: 'https://example.org/source',
  attribution: 'Test citation (not real)',
  meaning: 'Test meaning.',
  limitations: ['Test limitation.'],
  legend: [],
  feature_count: 0,
  coverage: { type: 'Polygon', coordinates: [] },
  method_version: 'test-0',
  dataset_version: 'v0',
  sample: true,
  tiles: {
    url: '/api/v1/tiles/test_layer/{z}/{x}/{y}.mvt',
    source_layer: 'test_layer',
    minzoom: 8,
    maxzoom: 14,
  },
  grid_id: null,
}

function renderMenu(props: Partial<AppMenuProps> = {}) {
  const handlers = {
    onSignOut: vi.fn(),
    onRecent: vi.fn(),
    onClearRecent: vi.fn(),
    onCheckPlace: vi.fn(),
  }
  render(
    <AppMenu
      account={null}
      signOutFailed={false}
      layers={[layer]}
      recent={[]}
      settings={<button type="button">Settings</button>}
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

describe('AppMenu (#145)', () => {
  it('names the app and the pilot area, and says it is screening only', () => {
    renderMenu()
    expect(screen.getByRole('heading', { level: 1, name: 'Land Check' })).toBeInTheDocument()
    expect(screen.getByText(MENU_COPY.subtitle)).toBeInTheDocument()
    expect(screen.getByText(MENU_COPY.pilotName)).toBeInTheDocument()
    expect(screen.getByText(MENU_COPY.pilotNote)).toBeInTheDocument()
  })

  it('marks the map as the current page', () => {
    renderMenu()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('button', { name: MENU_COPY.map })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: MENU_COPY.sources })).not.toHaveAttribute('aria-current')
  })

  it('opens the sources and method dialog, and a second click keeps it open', () => {
    renderMenu()
    const item = screen.getByRole('button', { name: MENU_COPY.sources })
    fireEvent.click(item)
    const dialog = screen.getByRole('dialog', { name: 'Sources and method' })
    expect(within(dialog).getByRole('region', { name: layer.title })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(item)
    fireEvent.click(item)
    expect(screen.getByRole('dialog', { name: 'Sources and method' })).toBeInTheDocument()
  })

  it('asks the app to put the cursor in the search from Check a place', () => {
    const { onCheckPlace } = renderMenu()
    fireEvent.click(screen.getByRole('button', { name: MENU_COPY.checkPlace }))
    expect(onCheckPlace).toHaveBeenCalledTimes(1)
  })

  it('says where recent places come from while there are none', () => {
    renderMenu()
    const recent = screen.getByRole('region', { name: MENU_COPY.recent })
    expect(recent).toHaveTextContent(MENU_COPY.noRecent)
    expect(within(recent).queryByRole('button')).not.toBeInTheDocument()
  })

  it('lists recent places by their coordinates, opens one and clears them', () => {
    const first = { lng: 27.6918, lat: 45.5561 }
    const second = { lng: 27.8704, lat: 45.6116 }
    const { onRecent, onClearRecent } = renderMenu({ recent: [first, second] })
    const recent = screen.getByRole('region', { name: MENU_COPY.recent })
    const items = within(recent).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual(['45.5561° N, 27.6918° E', '45.6116° N, 27.8704° E'])
    fireEvent.click(within(recent).getByRole('button', { name: '45.6116° N, 27.8704° E' }))
    expect(onRecent).toHaveBeenCalledWith(second)
    fireEvent.click(within(recent).getByRole('button', { name: 'Clear recent places' }))
    expect(onClearRecent).toHaveBeenCalledTimes(1)
  })

  it('shows the signed-in account with Sign out, and says when sign-out failed', () => {
    const account = { email: 'analyst@example.org', name: 'Test Analyst' }
    const { onSignOut } = renderMenu({ account, signOutFailed: true })
    const header = screen.getByRole('heading', { name: 'Land Check' }).closest('header')!
    expect(within(header).getByText(account.email)).toBeInTheDocument()
    fireEvent.click(within(header).getByRole('button', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
    expect(within(header).getByRole('alert')).toHaveTextContent('Sign-out failed. Try again.')
  })

  it('shows no account without sign-in, and renders Settings once', () => {
    renderMenu()
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Settings' })).toHaveLength(1)
  })

  it('opens the same items from the menu button on a narrow screen', () => {
    const { onCheckPlace } = renderMenu({ recent: [{ lng: 27.6918, lat: 45.5561 }] })
    const button = screen.getByRole('button', { name: MENU_COPY.menu })
    expect(button).toHaveClass('min-[901px]:hidden')
    fireEvent.click(button)
    const popover = screen.getByRole('dialog')
    expect(within(popover).getByRole('button', { name: MENU_COPY.sources })).toBeInTheDocument()
    expect(within(popover).getByRole('button', { name: '45.5561° N, 27.6918° E' })).toBeInTheDocument()
    fireEvent.click(within(popover).getByRole('button', { name: MENU_COPY.checkPlace }))
    expect(onCheckPlace).toHaveBeenCalledTimes(1)
    // Choosing an item closes the menu, so the map is in view again.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
