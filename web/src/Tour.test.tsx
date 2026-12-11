import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { SETTINGS_COPY, TOUR_STEPS } from './tourSteps'
import { GUIDE_STORAGE_KEY } from './tourStorage'

// MapLibre needs WebGL, which jsdom lacks. This stand-in can click a place.
vi.mock('./MapView', () => ({
  MapView: ({ onSelectPoint }: { onSelectPoint: (lng: number, lat: number) => void }) => (
    <div data-testid="map">
      <button type="button" onClick={() => onSelectPoint(27.8, 45.6)}>
        Click empty map
      </button>
    </div>
  ),
}))

const DAY = 86_400_000

const layer = {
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
  legend: [],
  feature_count: 2,
  coverage: null,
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

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function api({ signedOut = false } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/api/v1/me'))
        return signedOut
          ? json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in.' } }, 401)
          : json({}, 404)
      if (url.endsWith('/auth/config')) return json({ google: false })
      if (url.endsWith('/api/v1/layers')) return json({ layers: [layer] })
      if (url.includes('/api/v1/zones?'))
        return json({
          type: 'FeatureCollection',
          coverage: [{ layer_id: layer.id, status: 'full' }],
          features: [],
        })
      return json({}, 404)
    }),
  )
}

const stored = () => JSON.parse(window.localStorage.getItem(GUIDE_STORAGE_KEY) ?? 'null')
const remember = (lastShown: number | null, remind: boolean) =>
  window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ lastShown, remind }))
const guide = () => screen.queryByRole('dialog', { name: /./ })

async function openSettings() {
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }))
  return screen.findByRole('dialog', { name: 'Settings' })
}

beforeEach(() => {
  // A first visit: the shared test setup marks the guide as seen for every other test.
  window.localStorage.clear()
  api()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('guided manual (#137)', () => {
  it('does not say Compare is limited to one hazard, since its pickers allow any two layers', () => {
    const compare = TOUR_STEPS.find((step) => step.target === 'compare')
    expect(compare?.body).not.toMatch(/two layers of the same hazard side by side/)
    expect(compare?.body).toMatch(/any other layer/)
  })

  it('opens on the first visit with step 1, takes the focus and records when it was shown', async () => {
    const before = Date.now()
    render(<App />)
    const card = await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    expect(card).toHaveTextContent(`Step 1 of ${TOUR_STEPS.length}`)
    expect(card).toHaveFocus()
    expect(stored().lastShown).toBeGreaterThanOrEqual(before)
    expect(stored().remind).toBe(true)
    // The app behind it still works.
    expect(await screen.findByRole('checkbox', { name: layer.title })).toBeInTheDocument()
  })

  it('walks through every step in order with Next and Back, and Done closes it', async () => {
    render(<App />)
    await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
    TOUR_STEPS.forEach((step, i) => {
      const card = screen.getByRole('dialog', { name: step.title })
      expect(card).toHaveTextContent(`Step ${i + 1} of ${TOUR_STEPS.length}`)
      expect(card).toHaveTextContent(step.body)
      if (i < TOUR_STEPS.length - 1) fireEvent.click(within(card).getByRole('button', { name: 'Next' }))
    })
    const last = screen.getByRole('dialog', { name: TOUR_STEPS.at(-1)!.title })
    expect(within(last).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument()
    expect(within(last).queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
    fireEvent.click(within(last).getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS.at(-2)!.title })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(guide()).not.toBeInTheDocument()
    // Focus goes back to the page: to Settings, where the guide can be opened again.
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus()
  })

  it('has the steps in the agreed order, and none of them calls an area safe', () => {
    expect(TOUR_STEPS.map((step) => step.target)).toEqual([
      null,
      'layers',
      'map',
      'evidence-toggle',
      'evidence',
      'evidence-actions',
      'compare',
      'limits',
      'settings',
    ])
    // "Safe" appears only to say that no status means it.
    for (const step of TOUR_STEPS) {
      expect(step.body.replace('never mean the area is safe', '')).not.toMatch(/safe|low risk/i)
    }
    expect(TOUR_STEPS[4].body).toContain('Not observed, Outside modelled zone and No data never mean the area is safe.')
  })

  it('points each step at one element that is on the page', async () => {
    render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    for (const step of TOUR_STEPS) {
      // Each panel exists once at every screen size (#145), so the ring has one place to go.
      if (step.target) expect(document.querySelectorAll(`[data-tour="${step.target}"]`)).toHaveLength(1)
    }
  })

  it('unfolds the layers card on the map for the steps about layers (#145)', async () => {
    remember(Date.now(), true)
    render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    fireEvent.click(screen.getByRole('button', { name: 'Hide layers' }))
    const card = document.querySelector('[data-tour="layers"]')!
    expect(card).toHaveClass('min-[901px]:hidden')
    const settings = await openSettings()
    fireEvent.click(within(settings).getByRole('button', { name: SETTINGS_COPY.openNow }))
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[1].title })).toBeInTheDocument()
    expect(card).not.toHaveClass('min-[901px]:hidden')
  })

  it('opens the evidence panel on a wide screen for the steps about the evidence (#153)', async () => {
    render(<App />)
    const card = await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    const area = document.querySelector('.sheet-area')!
    const state = () => area.getAttribute('data-evidence')
    // Nothing is selected, so the panel is closed until a step needs it.
    expect(state()).toBe('closed')
    TOUR_STEPS.forEach((step, i) => {
      expect(screen.getByRole('dialog', { name: step.title })).toBeInTheDocument()
      // After an evidence step the panel slides out ("closing"), then it is closed.
      if (step.panel === 'evidence') expect(state()).toBe('open')
      else expect(state()).not.toBe('open')
      if (i < TOUR_STEPS.length - 1) fireEvent.keyDown(card, { key: 'ArrowRight' })
    })
    expect(TOUR_STEPS.some((step) => step.panel === 'evidence')).toBe(true)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(guide()).not.toBeInTheDocument()
    await vi.waitFor(() => expect(state()).toBe('closed'))
  })

  it('shows the Evidence button, since the evidence starts closed (#153)', async () => {
    render(<App />)
    const card = await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    const i = TOUR_STEPS.findIndex((step) => step.target === 'evidence-toggle')
    // It comes right after picking a place and before reading the evidence.
    expect(TOUR_STEPS[i - 1].target).toBe('map')
    expect(TOUR_STEPS[i + 1].target).toBe('evidence')
    for (let n = 0; n < i; n++) fireEvent.keyDown(card, { key: 'ArrowRight' })
    const step = screen.getByRole('dialog', { name: 'Open and hide the evidence' })
    expect(step).toHaveTextContent(`Step ${i + 1} of ${TOUR_STEPS.length}`)
    // The ring goes round the button, shown pressed with the evidence open beside it.
    const toggle = screen.getByRole('button', { name: 'Evidence panel' })
    expect(toggle).toHaveAttribute('data-tour', 'evidence-toggle')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('.sheet-area')).toHaveAttribute('data-evidence', 'open')
    // The button is hidden on a phone, so the text names the phone's tab too.
    expect(step).toHaveTextContent('On a phone, Evidence is a tab under the map.')
  })

  it('can be skipped or closed at any step', async () => {
    const { unmount } = render(<App />)
    await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    expect(guide()).not.toBeInTheDocument()
    unmount()
    window.localStorage.clear()
    render(<App />)
    await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    fireEvent.click(screen.getByRole('button', { name: 'Close the guide' }))
    expect(guide()).not.toBeInTheDocument()
  })

  it('moves with the arrow keys and closes with Esc', async () => {
    render(<App />)
    const card = await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    fireEvent.keyDown(card, { key: 'ArrowRight' })
    fireEvent.keyDown(card, { key: 'ArrowRight' })
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[2].title })).toBeInTheDocument()
    fireEvent.keyDown(card, { key: 'ArrowLeft' })
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[1].title })).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(guide()).not.toBeInTheDocument()
  })

  it('closes with Esc without clearing the selected place', async () => {
    remember(Date.now(), true)
    render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    expect(guide()).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Click empty map' }))
    const HERE = 'No flooding mapped in this acquisition. This does not mean the area is safe.'
    await screen.findByText(HERE)
    const settings = await openSettings()
    fireEvent.click(within(settings).getByRole('button', { name: SETTINGS_COPY.openNow }))
    await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(guide()).not.toBeInTheDocument()
    expect(screen.getByText(HERE)).toBeInTheDocument()
    // With the guide gone, Esc clears the selection as before.
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.getByText('Select a mapped area to see its evidence.')).toBeInTheDocument()
  })

  it('shows the panel a step points at in the phone sheet', async () => {
    const { container } = render(<App />)
    await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    const sheet = within(screen.getByRole('group', { name: 'Panel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge the panel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show the map' }))
    expect(container.querySelector('.sheet-area')).toHaveAttribute('data-sheet', 'peek')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(sheet.getByRole('button', { name: 'Layers' })).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('.sheet-area')).toHaveAttribute('data-sheet', 'half')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(sheet.getByRole('button', { name: 'Evidence' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('does not open while the sign-in screen is shown', async () => {
    api({ signedOut: true })
    render(<App />)
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument()
    expect(guide()).not.toBeInTheDocument()
    expect(window.localStorage.getItem(GUIDE_STORAGE_KEY)).toBeNull()
  })
})

describe('when the guide opens again', () => {
  it('stays closed for 14 days, then opens again', async () => {
    remember(Date.now() - 13 * DAY, true)
    const { unmount } = render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    expect(guide()).not.toBeInTheDocument()
    unmount()
    remember(Date.now() - 14 * DAY - 1000, true)
    render(<App />)
    expect(await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })).toBeInTheDocument()
  })

  it('does not open by itself when the setting is off', async () => {
    remember(Date.now() - 2 * DAY, false)
    const { unmount } = render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    expect(guide()).not.toBeInTheDocument()
    unmount()
    // Not even long after.
    remember(Date.now() - 60 * DAY, false)
    render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    expect(guide()).not.toBeInTheDocument()
  })
})

describe('Settings (#137)', () => {
  beforeEach(() => {
    remember(Date.now(), true)
  })

  it('turns the reminder off and on, and says the setting stays in this browser', async () => {
    render(<App />)
    const settings = await openSettings()
    expect(settings).toHaveTextContent(SETTINGS_COPY.kept)
    const reminder = within(settings).getByRole('switch', { name: SETTINGS_COPY.remind })
    expect(reminder).toBeChecked()
    fireEvent.click(reminder)
    expect(reminder).not.toBeChecked()
    expect(stored().remind).toBe(false)
    fireEvent.click(reminder)
    expect(reminder).toBeChecked()
    expect(stored().remind).toBe(true)
  })

  it('opens the guide at step 1 with "Open the guide now"', async () => {
    const before = Date.now()
    window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ lastShown: before - DAY, remind: false }))
    render(<App />)
    await screen.findByRole('checkbox', { name: layer.title })
    expect(guide()).not.toBeInTheDocument()
    const settings = await openSettings()
    fireEvent.click(within(settings).getByRole('button', { name: SETTINGS_COPY.openNow }))
    const card = await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument()
    expect(card).toHaveTextContent(`Step 1 of ${TOUR_STEPS.length}`)
    // Let the closing popover hand back its focus, which it must not take from the guide.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(card).toHaveFocus()
    // Opening it by hand counts as shown, and keeps the setting.
    expect(stored().lastShown).toBeGreaterThanOrEqual(before)
    expect(stored().remind).toBe(false)
  })
})

describe('with storage blocked', () => {
  it('still runs the app, opens the guide, and says the settings are not kept', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    render(<App />)
    expect(await screen.findByRole('dialog', { name: TOUR_STEPS[0].title })).toBeInTheDocument()
    expect(await screen.findByRole('checkbox', { name: layer.title })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close the guide' }))
    const settings = await openSettings()
    expect(settings).toHaveTextContent(SETTINGS_COPY.notKept)
    // The switch still works for this visit.
    const reminder = within(settings).getByRole('switch', { name: SETTINGS_COPY.remind })
    fireEvent.click(reminder)
    expect(reminder).not.toBeChecked()
  })
})
