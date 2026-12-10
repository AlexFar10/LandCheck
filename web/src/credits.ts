import { AttributionControl, type AttributionControlOptions, type Map as MapLibreMap } from 'maplibre-gl'

/** Below this width the map is in the phone layout, with the sheet under it (docs/DESIGN.md). */
export const NARROW_QUERY = '(max-width: 900px)'

export const isNarrow = () => window.matchMedia?.(NARROW_QUERY).matches ?? false

/**
 * How long the credits stay written out on a narrow map before they fold behind the "i" button.
 * OpenStreetMap's attribution guidelines (section 1.5.2) let credits fold "automatically after
 * five seconds", or on a map interaction such as panning, clicking or zooming, but they must be
 * seen without any interaction first (section 1.3). See docs/DESIGN.md and #144.
 */
export const CREDITS_SHOWN_MS = 5000

/**
 * The map's credits (FR-20). On a wide screen they are always written out, as before. On a narrow
 * map they open when the map does, as MapLibre's compact credits do, and fold behind the "i"
 * button after five seconds, or as soon as the map is dragged, clicked or zoomed by the user
 * (#144): written out, they covered about a quarter of a phone's map. The button opens them again
 * with the same text. Once the button has been used, only the user's own map moves fold them.
 */
export class MapCredits extends AttributionControl {
  private foldTimer: ReturnType<typeof setTimeout> | undefined

  constructor(options: AttributionControlOptions & { compact: boolean }) {
    super(options)
    const update = this._updateCompact
    this._updateCompact = () => {
      const wasCompact = this._container.classList.contains('maplibregl-compact')
      update()
      // MapLibre has just opened them by itself: they stay open for five seconds.
      if (!wasCompact && this._container.classList.contains('maplibregl-compact')) {
        this.stopTimer()
        this.foldTimer = setTimeout(this.fold, CREDITS_SHOWN_MS)
      }
    }
  }

  private stopTimer = () => {
    clearTimeout(this.foldTimer)
    this.foldTimer = undefined
  }

  /** MapLibre's own fold step, the one it takes on a drag. */
  private fold = () => {
    this.stopTimer()
    if (this._map) this._updateCompactMinimize()
  }

  /** A zoom or turn the user made, not one the app started (a flight to a searched place). */
  private onUserMove = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent) this.fold()
  }

  onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map)
    // A tap on the "i" button takes over from the timer.
    this._compactButton.addEventListener('click', this.stopTimer)
    map.on('click', this.fold)
    map.on('zoomstart', this.onUserMove)
    map.on('rotatestart', this.onUserMove)
    return container
  }

  onRemove(): void {
    this.stopTimer()
    this._map?.off('click', this.fold)
    this._map?.off('zoomstart', this.onUserMove)
    this._map?.off('rotatestart', this.onUserMove)
    super.onRemove()
  }
}

/** The credits for a map: folding on a narrow screen, written out on a wide one. */
export function mapCredits(narrow: boolean, customAttribution?: string): MapCredits {
  return new MapCredits({ compact: narrow, ...(customAttribution ? { customAttribution } : {}) })
}
