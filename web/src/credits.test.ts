import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { CREDITS_SHOWN_MS, isNarrow, mapCredits, NARROW_QUERY } from './credits'

type Handler = (event?: unknown) => void

/** Just what MapLibre's credits control reads from its map. */
function fakeMap(width: number) {
  const handlers: Record<string, Handler[]> = {}
  const map = {
    _getUIString: () => 'Toggle attribution',
    on: (type: string, fn: Handler) => ((handlers[type] ??= []).push(fn), map),
    off: (type: string, fn: Handler) => {
      handlers[type] = (handlers[type] ?? []).filter((h) => h !== fn)
      return map
    },
    getCanvasContainer: () => ({ offsetWidth: width }),
    style: undefined,
  }
  return {
    map: map as unknown as MapLibreMap,
    fire: (type: string, event: unknown = {}) => handlers[type]?.forEach((fn) => fn(event)),
    count: (type: string) => handlers[type]?.length ?? 0,
  }
}

const folded = (el: HTMLElement) =>
  el.classList.contains('maplibregl-compact') && !el.classList.contains('maplibregl-compact-show')
const open = (el: HTMLElement) => el.classList.contains('maplibregl-compact-show')

describe('map credits (#144)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('show on a narrow map without a tap, then fold behind the "i" button after five seconds', () => {
    const { map } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    // Seen first, with no interaction (OSMF attribution guidelines, 1.3).
    expect(open(el)).toBe(true)
    vi.advanceTimersByTime(CREDITS_SHOWN_MS - 1)
    expect(open(el)).toBe(true)
    vi.advanceTimersByTime(1)
    expect(folded(el)).toBe(true)
    expect(CREDITS_SHOWN_MS).toBe(5000)
    expect(el.querySelector('summary.maplibregl-ctrl-attrib-button')).toHaveAttribute(
      'aria-label',
      'Toggle attribution',
    )
  })

  it('fold as soon as the user drags, clicks, zooms or turns the map', () => {
    for (const [type, event] of [
      ['drag', {}],
      ['click', {}],
      ['zoomstart', { originalEvent: new Event('wheel') }],
      ['rotatestart', { originalEvent: new Event('touchmove') }],
    ] as const) {
      const { map, fire } = fakeMap(390)
      const el = mapCredits(true).onAdd(map)
      expect(open(el)).toBe(true)
      fire(type, event)
      expect(folded(el)).toBe(true)
    }
  })

  it("stay open while the app itself flies the map, such as to a searched place", () => {
    const { map, fire } = fakeMap(390)
    const el = mapCredits(true).onAdd(map)
    fire('zoomstart', {})
    expect(open(el)).toBe(true)
  })

  it('show for five seconds when MapLibre fills them in after the style loads', () => {
    const { map, fire } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    // Before the style loads there are no credits yet, and MapLibre leaves them as they are.
    vi.runAllTimers()
    el.classList.remove('maplibregl-compact', 'maplibregl-compact-show')
    el.classList.add('maplibregl-attrib-empty')
    fire('resize')
    expect(el.classList.contains('maplibregl-compact')).toBe(false)
    // Once they are filled in, MapLibre opens them, and they fold five seconds later.
    el.classList.remove('maplibregl-attrib-empty')
    fire('resize')
    expect(open(el)).toBe(true)
    vi.advanceTimersByTime(CREDITS_SHOWN_MS)
    expect(folded(el)).toBe(true)
  })

  it('open again on a tap, with no timer folding them, and fold on a second tap', () => {
    const { map, fire } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    fire('drag')
    expect(folded(el)).toBe(true)
    const button = el.querySelector<HTMLElement>('summary')!
    button.click()
    expect(open(el)).toBe(true)
    // The first five seconds are long over, and a later update leaves them open.
    vi.advanceTimersByTime(CREDITS_SHOWN_MS * 2)
    fire('resize')
    expect(open(el)).toBe(true)
    button.click()
    expect(folded(el)).toBe(true)
  })

  it('a tap during the first five seconds is not undone by the timer', () => {
    const { map } = fakeMap(390)
    const el = mapCredits(true).onAdd(map)
    const button = el.querySelector<HTMLElement>('summary')!
    button.click() // folds them
    button.click() // opens them again
    vi.advanceTimersByTime(CREDITS_SHOWN_MS)
    expect(open(el)).toBe(true)
  })

  it('are written out on a wide screen and never fold, as before', () => {
    const { map, fire } = fakeMap(1220)
    const el = mapCredits(false).onAdd(map)
    fire('resize')
    fire('click')
    vi.advanceTimersByTime(CREDITS_SHOWN_MS)
    expect(el.classList.contains('maplibregl-compact')).toBe(false)
    expect(el).toHaveAttribute('open')
  })

  it('stop listening and timing when removed from the map', () => {
    const { map, count } = fakeMap(390)
    const control = mapCredits(true)
    // jsdom also times the <details> element's own toggle event, so this reads the fold timer.
    const foldTimer = () => (control as unknown as { foldTimer?: unknown }).foldTimer
    control.onAdd(map)
    expect(count('click')).toBe(1)
    expect(foldTimer()).toBeDefined()
    control.onRemove()
    expect(count('click')).toBe(0)
    expect(count('zoomstart')).toBe(0)
    expect(count('rotatestart')).toBe(0)
    expect(foldTimer()).toBeUndefined()
  })

  it('keep the text they are given', () => {
    const control = mapCredits(true, 'Contains modified Copernicus Service information [2024]')
    expect(control.options.customAttribution).toBe('Contains modified Copernicus Service information [2024]')
    expect(mapCredits(false).options.customAttribution).toBeUndefined()
  })

  it('count as narrow at 900 px and below, like the rest of the phone layout', () => {
    const queries: string[] = []
    vi.stubGlobal('matchMedia', (query: string) => (queries.push(query), { matches: true }) as MediaQueryList)
    expect(isNarrow()).toBe(true)
    expect(queries).toEqual([NARROW_QUERY])
    expect(NARROW_QUERY).toBe('(max-width: 900px)')
  })
})
