import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppMenu, type AppMenuProps } from './AppMenu'
import { MENU_COPY } from './copy'

function renderMenu(props: Partial<AppMenuProps> = {}) {
  const handlers = {
    onSignOut: vi.fn(),
    onRecent: vi.fn(),
    onClearRecent: vi.fn(),
    onCheckPlace: vi.fn(),
    onPage: vi.fn(),
  }
  render(
    <AppMenu
      account={null}
      signOutFailed={false}
      page="map"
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

  it('lists the Overview, the map and the section pages, and marks the one on screen (#146)', () => {
    renderMenu({ page: 'ground' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual([
      MENU_COPY.overview,
      MENU_COPY.map,
      MENU_COPY.flood,
      MENU_COPY.ground,
      MENU_COPY.vegetation,
      MENU_COPY.sources,
    ])
    expect(within(nav).getByRole('heading', { name: MENU_COPY.sections })).toBeInTheDocument()
    const current = within(nav).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page')
    expect(current.map((b) => b.textContent)).toEqual([MENU_COPY.ground])
  })

  it('asks the app for the page an item names', () => {
    const { onPage } = renderMenu()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('button', { name: MENU_COPY.sources }))
    fireEvent.click(within(nav).getByRole('button', { name: MENU_COPY.overview }))
    fireEvent.click(within(nav).getByRole('button', { name: MENU_COPY.map }))
    expect(onPage.mock.calls).toEqual([['sources'], ['overview'], ['map']])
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

  it('closes the narrow menu when a page is chosen from it', () => {
    const { onPage } = renderMenu()
    fireEvent.click(screen.getByRole('button', { name: MENU_COPY.menu }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: MENU_COPY.flood }))
    expect(onPage).toHaveBeenCalledWith('flood')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
