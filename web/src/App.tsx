import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { InfoIcon, LayersIcon, MousePointerClickIcon, PanelLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { NEW_TAB_NOTE_ID } from '@/components/ExternalLink'
import {
  ApiError,
  getHealth,
  getLayers,
  getMe,
  getSummary,
  getZone,
  getZonesAt,
  signOut,
  type Account,
} from './api'
import { SignIn } from './SignIn'
import { isSignInReason, type SignInReason } from './signInReason'
import { LayerPanel } from './LayerPanel'
import { MapLegend } from './Legend'
import { EvidencePanel, type Around } from './EvidencePanel'
import { CopyLink } from './CopyLink'
import { ExportPdf } from './ExportPdf'
import { MapView } from './MapView'
import type { Camera } from './camera'
import { CompareMap } from './CompareMap'
import { defaultPair, validPair, type ComparePair } from './compare'
import { sheetRows, type Sheet } from './sheet'
import { SheetHandle } from './SheetHandle'
import { AppMenu } from './AppMenu'
import { SearchBox } from './SearchBox'
import { addRecent, readRecent, writeRecent } from './recentPlaces'
import { covers } from './geo'
import { Settings } from './Settings'
import { Tour } from './Tour'
import { TOUR_STEPS } from './tourSteps'
import { useGuide } from './useGuide'
import type { FoundPlace } from './SearchBox'
import { DISCLAIMER } from './copy'
import { formatViewHash, initialViewHash, parseViewHash, type Page, type ViewState } from './viewLink'
import { SectionPage, type SummaryState } from './pages/SectionPage'
import type { Evidence, Health, Layer, Place, Selection } from './types'

/** How long the evidence panel takes to slide out (`.evidence-leave` in index.css). */
const EVIDENCE_LEAVE_MS = 180

function sameSelection(a: Selection | null, b: Selection | null): boolean {
  if (a?.kind === 'zone' && b?.kind === 'zone') return a.id === b.id
  if (a?.kind === 'point' && b?.kind === 'point') return a.lng === b.lng && a.lat === b.lat
  return a === b
}

type Auth =
  | { kind: 'checking' }
  /** Sign-in is off (LANDCHECK_AUTH=off), so the app is open. */
  | { kind: 'open' }
  | { kind: 'signed_in'; account: Account }
  | { kind: 'signed_out'; reason: SignInReason | null }

/** The outcome the Google callback put in the address, e.g. /?signin=needs_invite. */
function signInOutcome(): SignInReason | null {
  const value = new URLSearchParams(window.location.search).get('signin')
  return isSignInReason(value) ? value : null
}

/** Shows the sign-in screen when sign-in is on and there is no session (PRD 12.8, Screen 4).
 * The API enforces sign-in. This only decides which screen to show. */
export default function App() {
  const [outcome] = useState(signInOutcome)
  const [auth, setAuth] = useState<Auth>({ kind: 'checking' })

  useEffect(() => {
    // The outcome is shown once, so a reload does not repeat it.
    const url = new URL(window.location.href)
    if (url.searchParams.has('signin')) {
      url.searchParams.delete('signin')
      window.history.replaceState(window.history.state, '', url)
    }
    let cancelled = false
    getMe()
      .then((account) => {
        if (!cancelled) setAuth(account ? { kind: 'signed_in', account } : { kind: 'open' })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) setAuth({ kind: 'signed_out', reason: outcome })
        // Any other failure shows up again, with its message, when the app loads its layers.
        else setAuth({ kind: 'open' })
      })
    return () => {
      cancelled = true
    }
  }, [outcome])

  // A request that loses its session mid-use goes back to the sign-in screen.
  const onAuthError = useCallback((err: unknown): boolean => {
    if (!(err instanceof ApiError) || err.status !== 401) return false
    setAuth({ kind: 'signed_out', reason: 'expired' })
    return true
  }, [])

  // A link pasted into this tab changes only the fragment, so the page does not reload. The app
  // writes its own hash with replaceState, which fires no hashchange, so every hashchange comes
  // from outside: open the view it names by starting the workspace again from the new hash.
  const [viewKey, setViewKey] = useState(0)
  useEffect(() => {
    const onHashChange = () => setViewKey((n) => n + 1)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const [signOutFailed, setSignOutFailed] = useState(false)
  const onSignOut = () => {
    signOut()
      .then(() => {
        setSignOutFailed(false)
        setAuth({ kind: 'signed_out', reason: null })
      })
      .catch(() => setSignOutFailed(true))
  }

  if (auth.kind === 'checking')
    return <p className="p-4 text-[13px] text-muted-foreground">Loading Land Check…</p>
  if (auth.kind === 'signed_out')
    return (
      <SignIn
        reason={auth.reason}
        onSignedIn={(account) => {
          setSignOutFailed(false)
          setAuth({ kind: 'signed_in', account })
        }}
      />
    )
  return (
    <Workspace
      key={viewKey}
      account={auth.kind === 'signed_in' ? auth.account : null}
      onSignOut={onSignOut}
      signOutFailed={signOutFailed}
      onAuthError={onAuthError}
    />
  )
}

interface WorkspaceProps {
  account: Account | null
  onSignOut: () => void
  signOutFailed: boolean
  /** True when the error was a lost session and the sign-in screen takes over. */
  onAuthError: (err: unknown) => boolean
}

/** The selection a link opens with: a zone at its place, else the place itself. */
function linkedSelection(view: ViewState): Selection | null {
  if (view.zone) return { kind: 'zone', id: view.zone.id, layerId: view.zone.layerId }
  if (view.at) return { kind: 'point', lng: view.at.lng, lat: view.at.lat }
  return null
}

function Workspace({ account, onSignOut, signOutFailed, onAuthError }: WorkspaceProps) {
  // A reload or a shared link opens the same place and layers (viewLink.ts).
  const [linked] = useState(() => parseViewHash(initialViewHash()))
  const [health, setHealth] = useState<Health | null>(null)
  const [layers, setLayers] = useState<Layer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  // Layers whose loaded tiles hold a zone drawn grey, so the legend can name that grey.
  const [unclassified, setUnclassified] = useState<Record<string, boolean>>({})
  // The year picked for each series while it is off, shared by the layer and evidence panels.
  const [pickedYears, setPickedYears] = useState<Record<string, string>>({})
  const [selection, setSelection] = useState<Selection | null>(() => linkedSelection(linked))
  // Where the user last clicked. In a large zone, other layers differ from place to place.
  const [place, setPlace] = useState<Place | null>(linked.at)
  const [evidence, setEvidence] = useState<Evidence>(() =>
    linkedSelection(linked) ? { status: 'loading' } : { status: 'idle' },
  )
  // For a selected zone: the other layers at the place clicked inside it.
  const [around, setAround] = useState<Around | null>(linked.zone ? { status: 'loading' } : null)
  // Below 900 px the evidence and the layers share a sheet over the bottom of the map.
  const [narrowTab, setNarrowTab] = useState<'evidence' | 'layers'>('evidence')
  const [sheet, setSheet] = useState<Sheet>('half')
  // Two layers side by side, or null for the normal map.
  const [compare, setCompare] = useState<ComparePair | null>(null)
  // The layers card on the map (#145). It starts folded when a link opens a comparison, so the
  // card does not cover the comparison's pickers.
  const [layersOpen, setLayersOpen] = useState(() => !linked.compare)
  // The evidence column on a wide screen (#153). A selection opens it. The Evidence button and the
  // panel's hide button close and reopen it without clearing the place, and clearing the selection
  // closes it. Below 900 px the sheet holds the panel whatever this says.
  const [evidenceOpen, setEvidenceOpen] = useState(() => linkedSelection(linked) !== null)
  // The places last checked in this browser, for the menu (recentPlaces.ts). A linked place counts.
  const [recent, setRecent] = useState<Place[]>(() =>
    linked.at ? addRecent(readRecent(), linked.at) : readRecent(),
  )
  // The layers on the map: the two compared ones during a comparison, else the sidebar's. The
  // evidence panel and the PDF follow the map, so they never describe other layers (#136 review).
  const onMap: Record<string, boolean> = compare
    ? { [compare.left]: true, [compare.right]: true }
    : visible
  // Where the map last stopped, so the compare view and the normal map open on the same view.
  const camera = useRef<Camera | null>(null)
  const keepCamera = useCallback((next: Camera) => {
    camera.current = next
  }, [])
  const lastCamera = useCallback(() => camera.current, [])
  // The layer last switched on from the evidence panel, so the list can point at it. `n` makes
  // a second click on the same layer point again.
  const [highlight, setHighlight] = useState<{ id: string; n: number } | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  // Where address search last sent the map. A new object each time, so the map moves again.
  const [flyTo, setFlyTo] = useState<{ lng: number; lat: number } | null>(linked.at)
  // The guided manual (#137). The workspace only renders once sign-in is settled, so the guide
  // never opens over the sign-in screen.
  const guide = useGuide()
  // The Overview and section pages (#146), or the map. The guide walks the map, so a guide that
  // opens by itself opens on the map.
  const [page, setPage] = useState<Page | 'map'>(() => (guide.step !== null ? 'map' : (linked.page ?? 'map')))
  // The figures behind the pages (GET /api/v1/summary), asked for when a page first needs them.
  const [summary, setSummary] = useState<SummaryState | null>(null)
  const [summaryTry, setSummaryTry] = useState(0)
  const needsSummary = page !== 'map' && page !== 'sources'
  const haveSummary = summary?.status === 'loaded'
  // Below 900 px, a guide step about a panel shows that panel in the sheet.
  const showPanel = useCallback((tab: 'evidence' | 'layers') => {
    setNarrowTab(tab)
    setSheet((prev) => (prev === 'peek' ? 'half' : prev))
    if (tab === 'layers') setLayersOpen(true)
  }, [])

  useEffect(() => {
    writeRecent(recent)
  }, [recent])

  useEffect(() => {
    let cancelled = false
    // The layer list drives the panel. Its failure is the error the user sees.
    getLayers()
      .then((response) => {
        if (cancelled) return
        // The zones themselves come as vector tiles, which the map loads for the area on screen.
        setLayers(response.layers)
        // A link's layers replace the defaults. Ids the API no longer serves are ignored.
        const on = linked.layers
        setVisible(
          Object.fromEntries(
            response.layers.map((layer) => [layer.id, on ? on.includes(layer.id) : layer.default_visible]),
          ),
        )
        // A link can open a comparison. A pair the API no longer serves opens the normal map.
        setCompare(validPair(linked.compare, response.layers))
      })
      .catch((err: unknown) => {
        if (cancelled || onAuthError(err)) return
        setError(err instanceof Error ? err.message : String(err))
      })
    // Health only says whether the API serves sample data, so its failure is not shown separately.
    getHealth()
      .then((response) => {
        if (!cancelled) setHealth(response)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [onAuthError, linked])

  useEffect(() => {
    if (!needsSummary || haveSummary) return
    let cancelled = false
    getSummary()
      .then((response) => {
        if (!cancelled) setSummary({ status: 'loaded', summary: response })
      })
      .catch((err: unknown) => {
        if (cancelled || onAuthError(err)) return
        setSummary({ status: 'error', message: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [needsSummary, haveSummary, summaryTry, onAuthError])

  useEffect(() => {
    if (selection === null) return
    let cancelled = false
    const request: Promise<Evidence> =
      selection.kind === 'zone'
        ? getZone(selection.id).then((zone) => ({ status: 'loaded', zone }))
        : getZonesAt(selection.lng, selection.lat).then((response) => ({
            status: 'point',
            response,
          }))
    request
      .then((result) => {
        if (!cancelled) setEvidence(result)
      })
      .catch((err: unknown) => {
        if (cancelled || onAuthError(err)) return
        setEvidence({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [selection, retryCount, onAuthError])
  // A click inside a zone also asks what every other layer says about that place.
  const zoneLng = selection?.kind === 'zone' && place ? place.lng : null
  const zoneLat = selection?.kind === 'zone' && place ? place.lat : null
  useEffect(() => {
    if (zoneLng === null || zoneLat === null) return
    let cancelled = false
    getZonesAt(zoneLng, zoneLat)
      .then((response) => {
        if (!cancelled) setAround({ status: 'loaded', response })
      })
      .catch((err: unknown) => {
        if (cancelled || onAuthError(err)) return
        setAround({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [zoneLng, zoneLat, retryCount, onAuthError])
  // The address bar follows the view, without adding history entries. Layers are written only when
  // they differ from the defaults, so a fresh start keeps a clean address.
  useEffect(() => {
    if (layers === null) return
    const on = layers.filter((layer) => visible[layer.id]).map((layer) => layer.id)
    const isDefault = layers.every((layer) => Boolean(visible[layer.id]) === layer.default_visible)
    const hash = formatViewHash({
      ...(page !== 'map' ? { page } : {}),
      at: place && selection ? place : null,
      zone: selection?.kind === 'zone' ? { id: selection.id, layerId: selection.layerId } : null,
      layers: isDefault ? null : on,
      ...(compare ? { compare: [compare.left, compare.right] as [string, string] } : {}),
    })
    if (hash === window.location.hash) return
    const url = new URL(window.location.href)
    url.hash = hash
    window.history.replaceState(window.history.state, '', url)
  }, [layers, visible, place, selection, compare, page])

  // "/" jumps to the address search, unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      const search = document.getElementById('address-search')
      if (!(search instanceof HTMLInputElement)) return
      event.preventDefault()
      // The map is shown again before the search can take the focus.
      flushSync(() => setPage('map'))
      search.focus()
      search.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Esc clears the selection, unless it is closing a dialog or editing the search box.
  useEffect(() => {
    if (selection === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [role="dialog"]')) return
      if (document.querySelector('[role="dialog"]')) return
      setSelection(null)
      setPlace(null)
      setAround(null)
      setEvidenceOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selection])

  // Loading starts in the event that causes it, not in the effect.
  // Clicking what is already selected changes nothing, so it must not start loading.
  // `at` is where in a zone the user clicked. A point is its own place.
  const select = (next: Selection | null, at: Place | null = null) => {
    const nextPlace = next?.kind === 'point' ? { lng: next.lng, lat: next.lat } : at
    const samePlace = selection?.kind === 'zone' && nextPlace?.lng === place?.lng && nextPlace?.lat === place?.lat
    if (next?.kind !== 'zone' || !nextPlace) setAround(null)
    else if (!samePlace) setAround({ status: 'loading' })
    setPlace(nextPlace)
    // Every place checked goes to the top of the recent places. Only the point is kept.
    if (nextPlace) setRecent((prev) => addRecent(prev, nextPlace))
    if (next !== null) {
      setNarrowTab('evidence')
      setSheet((prev) => (prev === 'peek' ? 'half' : prev))
    }
    // Even the place already selected reopens a hidden column.
    setEvidenceOpen(next !== null)
    if (sameSelection(next, selection)) return
    setSelection(next)
    if (next !== null) setEvidence({ status: 'loading' })
  }

  // A searched address opens the evidence of its point, like a click on the map (#70).
  const selectPlace = (place: FoundPlace) => {
    setFlyTo({ lng: place.lng, lat: place.lat })
    select({ kind: 'point', lng: place.lng, lat: place.lat, label: place.label })
  }

  // A search that finds nothing clears the place of an earlier search, so its evidence is not
  // taken for the new address. A place clicked on the map stays.
  const clearSearchedPlace = () => {
    setSelection((prev) => (prev?.kind === 'point' && prev.label ? null : prev))
  }

  const retryEvidence = () => {
    setEvidence({ status: 'loading' })
    if (around) setAround({ status: 'loading' })
    setRetryCount((n) => n + 1)
  }

  // With nothing selected the panel is always idle, whatever the last request did.
  const shownEvidence: Evidence = selection === null ? { status: 'idle' } : evidence
  // On a wide screen the evidence column is closed until a place is selected, so the map has the
  // whole width while the user looks around (#153). The guide opens it for its evidence steps.
  const guidePanel = guide.step !== null ? TOUR_STEPS[guide.step]?.panel : undefined
  const evidenceShown = evidenceOpen || (page === 'map' && guidePanel === 'evidence')
  // When it closes, the panel slides out first and the map takes its place after, unless the
  // system asks for reduced motion. Derived during render, so no frame shows it gone too early.
  const [wasShown, setWasShown] = useState(evidenceShown)
  const [leaving, setLeaving] = useState(false)
  if (wasShown !== evidenceShown) {
    setWasShown(evidenceShown)
    setLeaving(!evidenceShown && !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false))
  }
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(false), EVIDENCE_LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving])
  // The column keeps its place in the layout while the panel slides out.
  const evidenceColumn = evidenceShown || leaving
  const selectedId = selection?.kind === 'zone' ? selection.id : null

  // Sets the state the checkbox asks for instead of flipping it, so a repeated event is harmless.
  const setLayerVisible = (id: string, show: boolean) => {
    setVisible((prev) => (prev[id] === show ? prev : { ...prev, [id]: show }))
    if (!show && selection?.kind === 'zone' && selection.layerId === id) setSelection(null)
  }

  const setLayerLoading = (id: string, busy: boolean) => {
    setLoading((prev) => (Boolean(prev[id]) === busy ? prev : { ...prev, [id]: busy }))
  }

  const loadingTitles = (layers ?? [])
    .filter((layer) => visible[layer.id] && loading[layer.id] && !failed[layer.id])
    .map((layer) => layer.title)

  const setLayerUnclassified = (id: string, present: boolean) => {
    setUnclassified((prev) => (Boolean(prev[id]) === present ? prev : { ...prev, [id]: present }))
  }

  // One broken layer must not hide the others. It shows as not assessed. A tile refused for a
  // lost session goes back to the sign-in screen instead, like any other API request.
  const markLayerFailed = (id: string, status?: number) => {
    if (status === 401 && onAuthError(new ApiError(401, 'UNAUTHENTICATED', 'Sign in again.'))) return
    setFailed((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }

  const isSample = health?.sample === true || layers?.some((layer) => layer.sample) === true

  // The search card and the layers card float over the map (Stefana's mockups A and B, #145).
  // Below 900 px their column dissolves (`contents`): the search stays over the top of the map and
  // the layers go into the sheet, so each panel exists once and the guide finds one target.
  // Beside the Layers button: hides and shows the evidence column without clearing the place.
  const evidenceButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={evidenceShown ? 'default' : 'outline'}
          size="icon"
          aria-label="Evidence panel"
          aria-pressed={evidenceShown}
          aria-controls="evidence-column"
          data-tour="evidence-toggle"
          className="size-11 shrink-0 rounded-xl shadow-md max-[900px]:hidden"
          onClick={() => setEvidenceOpen(!evidenceShown)}
        >
          <PanelLeftIcon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{evidenceShown ? 'Hide evidence' : 'Show evidence'}</TooltipContent>
    </Tooltip>
  )

  const layersButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={layersOpen ? 'default' : 'outline'}
          size="icon"
          aria-label="Layers"
          aria-pressed={layersOpen}
          aria-controls="layers-card"
          className="size-11 shrink-0 rounded-xl shadow-md max-[900px]:hidden"
          onClick={() => setLayersOpen((open) => !open)}
        >
          <LayersIcon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{layersOpen ? 'Hide layers' : 'Show layers'}</TooltipContent>
    </Tooltip>
  )

  return (
    <div className="grid h-full grid-cols-[220px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_minmax(0,1fr)]">
      <AppMenu
        account={account}
        onSignOut={onSignOut}
        signOutFailed={signOutFailed}
        page={page}
        onPage={setPage}
        recent={recent}
        onRecent={(at) => {
          // A recent place is only a point: no address text was kept (recentPlaces.ts).
          setPage('map')
          setFlyTo({ lng: at.lng, lat: at.lat })
          select({ kind: 'point', lng: at.lng, lat: at.lat })
        }}
        onClearRecent={() => setRecent([])}
        onCheckPlace={() => {
          flushSync(() => setPage('map'))
          const search = document.getElementById('address-search')
          if (search instanceof HTMLInputElement) search.focus()
        }}
        settings={
          <Settings
            remind={guide.remind}
            onRemind={guide.setRemind}
            onOpenGuide={() => {
              setPage('map')
              guide.open()
            }}
            saved={guide.saved}
          />
        }
      />

      {/* Below 900 px the map sits above a sheet that holds the switch and one panel. The map
          runs 16 px under the sheet's rounded top. The sheet's three sizes are the third row's
          height (sheet.ts), and the map shrinks with it, so its credits stay in view. */}
      {/* A page covers the map, which stays loaded underneath so it comes back as it was. */}
      <div
        className={cn(
          'sheet-area relative col-start-2 row-start-1 grid min-h-0 grid-rows-[minmax(0,1fr)_auto] max-[900px]:col-start-1 max-[900px]:row-start-2 max-[900px]:grid-cols-1',
          evidenceColumn
            ? 'grid-cols-[400px_minmax(0,1fr)] max-[1300px]:grid-cols-[360px_minmax(0,1fr)]'
            : 'grid-cols-[minmax(0,1fr)]',
          sheetRows(sheet, compare !== null),
          page !== 'map' && 'invisible',
        )}
        inert={page !== 'map'}
        data-sheet={sheet}
        data-evidence={evidenceShown ? 'open' : leaving ? 'closing' : 'closed'}
      >
        <div
          role="group"
          aria-label="Panel"
          className="sheet-top relative z-10 hidden flex-col rounded-t-2xl border-t bg-background px-4 pt-2 pb-2 shadow-[0_-6px_16px_-8px_rgb(0_0_0/0.25)] max-[900px]:col-start-1 max-[900px]:row-start-2 max-[900px]:flex"
        >
          <SheetHandle sheet={sheet} onSheet={setSheet} />
          <div className="flex gap-1">
            {(['evidence', 'layers'] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                size="sm"
                variant={narrowTab === tab ? 'default' : 'outline'}
                aria-pressed={narrowTab === tab}
                className="flex-1"
                onClick={() => {
                  setNarrowTab(tab)
                  setSheet((prev) => (prev === 'peek' ? 'half' : prev))
                }}
              >
                {tab === 'evidence' ? 'Evidence' : 'Layers'}
              </Button>
            ))}
          </div>
        </div>
        <div
          className={cn(
            'col-start-1 row-start-1 min-h-0 border-r max-[900px]:z-10 max-[900px]:row-start-3 max-[900px]:overflow-hidden max-[900px]:border-r-0 max-[900px]:bg-background',
            'panel-enter',
            narrowTab !== 'evidence' && 'max-[900px]:hidden',
            !evidenceColumn && 'min-[901px]:hidden',
            evidenceShown ? 'evidence-enter' : leaving && 'evidence-leave',
          )}
          id="evidence-column"
          inert={leaving}
          data-tour="evidence"
        >
          <EvidencePanel
            evidence={shownEvidence}
            layers={layers ?? []}
            visible={onMap}
            failed={failed}
            place={selection?.kind === 'point' ? selection : null}
            placeLabel={selection?.kind === 'point' ? selection.label : undefined}
            onRetry={retryEvidence}
            onHide={(byKeyboard) => {
              setEvidenceOpen(false)
              // From the keyboard, the focus goes to the Evidence button over the map, which opens
              // the panel again. A mouse user sees that button already, without its tooltip.
              if (byKeyboard)
                document.querySelector<HTMLElement>('[aria-controls="evidence-column"]')?.focus()
            }}
            onClear={() => {
              select(null)
              // On a wide screen the panel closes with its button, so the focus goes to the map,
              // where the arrow keys pan. Below 900 px the sheet and its button stay.
              if (window.matchMedia?.('(min-width: 901px)').matches)
                document.querySelector<HTMLElement>('main[aria-label="Map"] .maplibregl-canvas')?.focus()
            }}
            onShowLayer={(id) => {
              // "Show on map" leaves a comparison, so the layer really is on the map.
              setCompare(null)
              setLayerVisible(id, true)
              setHighlight((prev) => ({ id, n: (prev?.n ?? 0) + 1 }))
            }}
            around={selection?.kind === 'zone' ? (around ?? undefined) : undefined}
            picked={pickedYears}
            actions={
              place &&
              (shownEvidence.status === 'loaded' || shownEvidence.status === 'point') && (
                <>
                  <CopyLink />
                  {layers?.some((layer) => onMap[layer.id]) && (
                    <ExportPdf
                      place={place}
                      address={selection?.kind === 'point' ? selection.label : null}
                      zone={shownEvidence.status === 'loaded' ? shownEvidence.zone : null}
                      layers={layers}
                      visible={onMap}
                      onAuthError={onAuthError}
                    />
                  )}
                </>
              )
            }
          />
        </div>
        {/* The disclaimer stays in view without opening anything (FR-21): under the evidence, under
            the whole map while the evidence is closed (#153), and below 900 px under the sheet in
            every size. */}
        <footer
          data-tour="limits"
          className={cn(
            'col-start-1 row-start-2 flex gap-2 border-t bg-subtle px-4 py-2.5 text-[12px] leading-[17px] text-ink-2 max-[900px]:z-10 max-[900px]:row-start-4 max-[900px]:border-r-0 max-[900px]:py-1.5',
            evidenceColumn && 'border-r',
          )}
        >
          <InfoIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <p>{DISCLAIMER}</p>
        </footer>
        <main
          aria-label="Map"
          data-tour="map"
          className={cn(
            'relative isolate row-start-1 min-h-0 min-w-0 overflow-hidden max-[900px]:col-start-1 max-[900px]:row-span-1 max-[900px]:row-start-1 max-[900px]:-mb-4',
            evidenceColumn ? 'col-start-2 row-span-2' : 'col-start-1 row-span-1',
          )}
        >
          {compare && layers ? (
            <CompareMap
              layers={layers}
              pair={compare}
              onPair={setCompare}
              onClose={() => setCompare(null)}
              selectedId={selectedId}
              point={selection?.kind === 'point' ? selection : null}
              flyTo={flyTo}
              startCamera={lastCamera}
              onCamera={keepCamera}
              onSelect={(id, layerId, at) => select({ kind: 'zone', id, layerId }, at)}
              onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
              onLayerError={markLayerFailed}
              onLayerLoading={setLayerLoading}
              loadingTitles={loadingTitles}
            />
          ) : (
            <MapView
              steady
              layers={layers ?? []}
              visible={visible}
              selectedId={selectedId}
              point={selection?.kind === 'point' ? selection : null}
              flyTo={flyTo}
              startCamera={lastCamera}
              onCamera={keepCamera}
              onSelect={(id, layerId, at) => select({ kind: 'zone', id, layerId }, at)}
              onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
              onLayerError={markLayerFailed}
              onLayerLoading={setLayerLoading}
              loadingTitles={loadingTitles}
              onUnclassified={setLayerUnclassified}
            />
          )}
          {isSample && (
            // The layer panel announces sample data. This only marks the map.
            <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10 rounded-md border-2 border-dashed border-sample">
              <span className="absolute top-2 right-14 rounded bg-sample px-2.5 py-1 text-xs font-semibold tracking-wider text-white max-[900px]:top-auto max-[900px]:right-auto max-[900px]:bottom-7 max-[900px]:left-1/2 max-[900px]:-translate-x-1/2">
                SAMPLE DATA
              </span>
            </div>
          )}
        </main>

        {/* The left of the map holds the cards, up to the zoom buttons. The credits keep to the
            right of the layers card (index.css), so no card covers them. The cards take the map's
            grid area, so they move with it when the evidence opens, and never cover the
            disclaimer under the map while it is closed (#153). */}
        <div
          className={cn(
            'pointer-events-none absolute top-3 right-14 bottom-3 left-3 z-10 flex flex-col items-start gap-2 max-[900px]:contents',
            // An absolutely placed grid child needs its end lines: `auto` means the grid's edge.
            evidenceColumn ? 'col-start-2 row-start-1 row-end-3' : 'col-start-1 row-start-1 row-end-2',
          )}
        >
          {/* Below 900 px it stops short of the zoom buttons, and a comparison hides it: its
              pickers need the top of the small map, and the credits stay clear. */}
          <div
            className={cn(
              'pointer-events-auto flex w-full max-w-[480px] flex-col gap-2 max-[900px]:col-start-1 max-[900px]:row-start-1 max-[900px]:m-3 max-[900px]:mr-14 max-[900px]:w-auto max-[900px]:max-w-none max-[900px]:self-start',
              compare && 'max-[900px]:hidden',
            )}
          >
            <div className="flex items-start gap-2">
              <div className="relative min-w-0 flex-1" data-tour="search">
                <SearchBox
                  onFound={selectPlace}
                  onMiss={clearSearchedPlace}
                  hasData={
                    layers ? (lng, lat) => layers.some((layer) => covers(layer.coverage, lng, lat)) : undefined
                  }
                />
              </div>
              {evidenceButton}
              {layersButton}
            </div>
            {selection === null && compare === null && layers !== null && layers.length > 0 && (
              <p className="map-hint flex max-w-[340px] items-center gap-2 rounded-lg border bg-background/95 px-3 py-2 text-[12.5px] leading-[18px] text-ink-2 shadow-md max-[900px]:max-w-none">
                <MousePointerClickIcon aria-hidden="true" className="size-4 shrink-0" />
                Click any place on the map, or search an address, to see what each source recorded there.
              </p>
            )}
          </div>
          <div
            id="layers-card"
            className={cn(
              'pointer-events-auto min-h-0 w-[340px] max-w-full overflow-hidden rounded-xl border bg-subtle shadow-md max-[900px]:z-10 max-[900px]:w-auto max-[900px]:col-start-1 max-[900px]:row-start-3 max-[900px]:rounded-none max-[900px]:border-0 max-[900px]:bg-background max-[900px]:shadow-none',
              'panel-enter',
              narrowTab !== 'layers' && 'max-[900px]:hidden',
              !layersOpen && 'min-[901px]:hidden',
            )}
            data-tour="layers"
          >
            <LayerPanel
              health={health}
              layers={layers}
              error={error}
              visible={visible}
              failed={failed}
              loading={loading}
              unclassified={unclassified}
              onToggle={setLayerVisible}
              highlight={highlight}
              comparing={compare !== null}
              onCompare={
                layers && defaultPair(layers, visible)
                  ? () => {
                      const next = compare ? null : defaultPair(layers, visible)
                      setCompare(next)
                      // The card would cover the comparison's pickers, so it folds away.
                      if (next) setLayersOpen(false)
                    }
                  : undefined
              }
              picked={pickedYears}
              onPick={(id, layerId) => setPickedYears((prev) => ({ ...prev, [id]: layerId }))}
              onFold={() => setLayersOpen(false)}
            />
          </div>
          {/* The folded card leaves the legends of the layers that are on, so the map's colours
              stay explained (FR-04). Wide screens only: below 900 px the sheet holds the layers.
              A comparison has its own legends in the pickers. */}
          {!layersOpen && compare === null && layers && (
            <MapLegend
              layers={layers}
              visible={visible}
              failed={failed}
              unclassified={unclassified}
              className="pointer-events-auto hidden min-[901px]:flex"
            />
          )}
        </div>
      </div>
      {page !== 'map' && (
        <SectionPage
          page={page}
          layers={layers}
          layersError={error}
          summary={summary ?? { status: 'loading' }}
          onRetry={() => {
            setSummary(null)
            setSummaryTry((n) => n + 1)
          }}
          onPage={setPage}
        />
      )}

      {guide.step !== null && page === 'map' && (
        <Tour
          steps={TOUR_STEPS}
          step={guide.step}
          onStep={guide.setStep}
          onClose={guide.close}
          onPanel={showPanel}
        />
      )}
      <Toaster />
      <span id={NEW_TAB_NOTE_ID} hidden>
        Opens in a new tab
      </span>
    </div>
  )
}
