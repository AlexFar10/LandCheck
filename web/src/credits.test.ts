/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { isNarrow, mapCredits, NARROW_QUERY, OSM_COPYRIGHT_URL } from './credits'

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
const button = (el: HTMLElement) => el.querySelector<HTMLElement>('summary.maplibregl-ctrl-attrib-button')!
const short = (el: HTMLElement) => el.querySelector<HTMLElement>('.lc-credits-short')

describe('map credits (#144)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('start folded on a narrow map, with "© OpenStreetMap" beside the "i" button', () => {
    const { map } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    expect(folded(el)).toBe(true)
    expect(button(el)).toHaveAttribute('aria-expanded', 'false')
    expect(button(el)).toHaveAttribute('aria-label', 'Toggle attribution')
    // The OpenStreetMap credit is seen without a tap (OSMF attribution guidelines 1.3), in a form
    // they accept (1.4), linked to the licence. The CSS shows it only while the credits are folded.
    expect(short(el)).toHaveTextContent(/^© OpenStreetMap$/)
    expect(short(el)!.querySelector('a')).toHaveAttribute('href', OSM_COPYRIGHT_URL)
    expect(short(el)!.nextElementSibling).toHaveClass('maplibregl-ctrl-attrib-inner')
    // The <details> element stays open, so the short credit is never hidden with the full ones.
    expect(el).toHaveAttribute('open')
  })

  it('open on a tap of the "i" button and fold on a second tap, with the element kept open', () => {
    const { map } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    button(el).click()
    expect(open(el)).toBe(true)
    expect(button(el)).toHaveAttribute('aria-expanded', 'true')
    expect(el).toHaveAttribute('open')
    button(el).click()
    expect(folded(el)).toBe(true)
    expect(button(el)).toHaveAttribute('aria-expanded', 'false')
    expect(el).toHaveAttribute('open')
  })

  it('stay open after a tap until the user drags, clicks, zooms or turns the map', () => {
    for (const [type, event] of [
      ['drag', {}],
      ['click', {}],
      ['zoomstart', { originalEvent: new Event('wheel') }],
      ['rotatestart', { originalEvent: new Event('touchmove') }],
    ] as const) {
      const { map, fire } = fakeMap(390)
      const el = mapCredits(true).onAdd(map)
      button(el).click()
      fire('resize')
      expect(open(el)).toBe(true)
      fire(type, event)
      expect(folded(el)).toBe(true)
      expect(button(el)).toHaveAttribute('aria-expanded', 'false')
    }
  })

  it('stay open while the app itself flies the map, such as to a searched place', () => {
    const { map, fire } = fakeMap(390)
    const el = mapCredits(true).onAdd(map)
    button(el).click()
    fire('zoomstart', {})
    expect(open(el)).toBe(true)
  })

  it('start folded too when MapLibre fills them in after the style loads', () => {
    const { map, fire } = fakeMap(390)
    const el = mapCredits(true, 'Copernicus EMS').onAdd(map)
    // Before the style loads there are no credits yet, and MapLibre leaves them as they are.
    el.classList.remove('maplibregl-compact', 'maplibregl-compact-show')
    el.classList.add('maplibregl-attrib-empty')
    fire('resize')
    expect(el.classList.contains('maplibregl-compact')).toBe(false)
    // Once they are filled in, MapLibre would open them: they fold at once.
    el.classList.remove('maplibregl-attrib-empty')
    fire('resize')
    expect(folded(el)).toBe(true)
  })

  it('are written out on a wide screen and never fold, as before', () => {
    const { map, fire } = fakeMap(1220)
    const el = mapCredits(false).onAdd(map)
    fire('resize')
    fire('click')
    fire('drag')
    expect(el.classList.contains('maplibregl-compact')).toBe(false)
    expect(el).toHaveAttribute('open')
    expect(button(el)).not.toHaveAttribute('aria-expanded')
  })

  it('stop listening when removed from the map', () => {
    const { map, count } = fakeMap(390)
    const control = mapCredits(true)
    control.onAdd(map)
    expect(count('click')).toBe(1)
    control.onRemove()
    for (const type of ['click', 'drag', 'zoomstart', 'rotatestart']) expect(count(type)).toBe(0)
  })

  it('keep the text they are given', () => {
    const control = mapCredits(true, 'Contains modified Copernicus Service information [2024]')
    expect(control.options.customAttribution).toBe('Contains modified Copernicus Service information [2024]')
    expect(mapCredits(false).options.customAttribution).toBeUndefined()
  })

  it('show the short credit only while folded, and scroll when open (index.css)', () => {
    // Read from disk, because Vitest does not load CSS into tests. Tests run from web/.
    const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8')
    const rule = (selector: string) => {
      const at = css.indexOf(selector + ' {')
      expect(at).toBeGreaterThan(-1)
      return css.slice(at, css.indexOf('}', at))
    }
    expect(rule('.lc-credits-short')).toMatch(/display:\s*none/)
    expect(rule('.maplibregl-ctrl-attrib.maplibregl-compact:not(.maplibregl-compact-show) .lc-credits-short')).toMatch(
      /display:\s*block/,
    )
    const opened = rule('.maplibregl-ctrl-attrib.maplibregl-compact-show .maplibregl-ctrl-attrib-inner')
    expect(opened).toMatch(/max-height:\s*8rem/)
    expect(opened).toMatch(/overflow-y:\s*auto/)
  })

  it('count as narrow at 900 px and below, like the rest of the phone layout', () => {
    const queries: string[] = []
    vi.stubGlobal('matchMedia', (query: string) => (queries.push(query), { matches: true }) as MediaQueryList)
    expect(isNarrow()).toBe(true)
    expect(queries).toEqual([NARROW_QUERY])
    expect(NARROW_QUERY).toBe('(max-width: 900px)')
  })
})
