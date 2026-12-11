import { AttributionControl, type AttributionControlOptions, type Map as MapLibreMap } from 'maplibre-gl'

/** Below this width the map is in the phone layout, with the sheet under it (docs/DESIGN.md). */
export const NARROW_QUERY = '(max-width: 900px)'

export const isNarrow = () => window.matchMedia?.(NARROW_QUERY).matches ?? false

/** Where the OpenStreetMap credit links: the licence and the contributors (ODbL). */
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright'

/**
 * The short credit a narrow map keeps on screen while its full credits are folded: "© OpenStreetMap",
 * linked to the copyright page. OpenStreetMap's attribution guidelines accept this form (section
 * 1.4) and want the credit seen without a tap (section 1.3). See D-21 and #144.
 */
export function shortOsmCredit(): HTMLElement {
  const short = document.createElement('span')
  short.className = 'lc-credits-short'
  short.append('© ')
  const link = document.createElement('a')
  link.href = OSM_COPYRIGHT_URL
  link.target = '_blank'
  link.rel = 'noopener'
  link.textContent = 'OpenStreetMap'
  short.append(link)
  return short
}

/**
 * The map's credits (FR-20). On a wide screen they are always written out, as before. On a narrow
 * map, written out, they covered about a quarter of a phone's map (#144), so there they start
 * folded behind the "i" button, with only "© OpenStreetMap" beside it. The button opens the full
 * credits, every layer's included, with the same text as on a wide screen, and folds them again.
 * A drag, click, zoom or turn of the map by the user folds them too, as MapLibre does on a drag.
 *
 * It uses MapLibre's private members (`_updateCompact`, `_toggleAttribution`, `_updateCompactMinimize`,
 * `_container`, `_innerContainer`, `_compactButton`), which are not public API and may change in any
 * release that `^6.19.0` in package.json allows. After upgrading MapLibre, run credits.test.ts and
 * check the phone credits in a browser.
 */
export class MapCredits extends AttributionControl {
  constructor(options: AttributionControlOptions & { compact: boolean }) {
    super(options)
    const update = this._updateCompact
    this._updateCompact = () => {
      const wasCompact = this._container.classList.contains('maplibregl-compact')
      update()
      // MapLibre has just opened them by itself, as it does when a map first gets credits: they
      // start folded instead, with the short credit showing.
      if (!wasCompact && this._container.classList.contains('maplibregl-compact')) this.fold()
    }
    // MapLibre's toggle leaves the <details> element to open and close itself, which would also
    // hide the short credit. Here the element stays open and only the full credits fold.
    this._toggleAttribution = (event?: Event) => {
      event?.preventDefault()
      if (!this._container.classList.contains('maplibregl-compact')) return
      this._container.classList.toggle('maplibregl-compact-show')
      this.sync()
    }
  }

  /** Keeps the <details> element open and says on the button whether the credits are open. */
  private sync() {
    const compact = this._container.classList.contains('maplibregl-compact')
    this._container.setAttribute('open', '')
    if (compact) {
      this._compactButton.setAttribute('aria-expanded', String(this._container.classList.contains('maplibregl-compact-show')))
    } else {
      this._compactButton.removeAttribute('aria-expanded')
    }
  }

  /** MapLibre's own fold step, the one it takes on a drag. */
  private fold = () => {
    if (this._map) this._updateCompactMinimize()
    this.sync()
  }

  /** A zoom or turn the user made, not one the app started (a flight to a searched place). */
  private onUserMove = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent) this.fold()
  }

  onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map)
    container.insertBefore(shortOsmCredit(), this._innerContainer)
    this.sync()
    map.on('drag', this.fold)
    map.on('click', this.fold)
    map.on('zoomstart', this.onUserMove)
    map.on('rotatestart', this.onUserMove)
    return container
  }

  onRemove(): void {
    this._map?.off('drag', this.fold)
    this._map?.off('click', this.fold)
    this._map?.off('zoomstart', this.onUserMove)
    this._map?.off('rotatestart', this.onUserMove)
    super.onRemove()
  }
}

/** The credits for a map: folded to "© OpenStreetMap" on a narrow screen, written out on a wide one. */
export function mapCredits(narrow: boolean, customAttribution?: string): MapCredits {
  return new MapCredits({ compact: narrow, ...(customAttribution ? { customAttribution } : {}) })
}
