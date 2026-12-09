import { useCallback, useEffect, useRef, useState } from 'react'
import { InfoIcon, LogOutIcon, MousePointerClickIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { cn } from '@/lib/utils'
import { NEW_TAB_NOTE_ID } from '@/components/ExternalLink'
import { LogoMark } from '@/components/LogoMark'
import {
  ApiError,
  getHealth,
  getLayers,
  getMe,
  getZone,
  getZonesAt,
  signOut,
  type Account,
} from './api'
import { SignIn } from './SignIn'
import { isSignInReason, type SignInReason } from './signInReason'
import { LayerPanel } from './LayerPanel'
import { EvidencePanel, type Around } from './EvidencePanel'
import { CopyLink } from './CopyLink'
import { ExportPdf } from './ExportPdf'
import { MapView } from './MapView'
import type { Camera } from './camera'
import { CompareMap } from './CompareMap'
import { defaultPair, validPair, type ComparePair } from './compare'
import { SHEET_ROWS, type Sheet } from './sheet'
import { SheetHandle } from './SheetHandle'
import { Methodology } from './Methodology'
import { SearchBox } from './SearchBox'
import { covers } from './geo'
import { Settings } from './Settings'
import { Tour } from './Tour'
import { TOUR_STEPS } from './tourSteps'
import { useGuide } from './useGuide'
import type { FoundPlace } from './SearchBox'
import { DISCLAIMER } from './copy'
import { formatViewHash, initialViewHash, parseViewHash, type ViewState } from './viewLink'
import type { Evidence, Health, Layer, Place, Selection } from './types'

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
  // Below 900 px, a guide step about a panel shows that panel in the sheet.
  const showPanel = useCallback((tab: 'evidence' | 'layers') => {
    setNarrowTab(tab)
    setSheet((prev) => (prev === 'peek' ? 'half' : prev))
  }, [])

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
      at: place && selection ? place : null,
      zone: selection?.kind === 'zone' ? { id: selection.id, layerId: selection.layerId } : null,
      layers: isDefault ? null : on,
      ...(compare ? { compare: [compare.left, compare.right] as [string, string] } : {}),
    })
    if (hash === window.location.hash) return
    const url = new URL(window.location.href)
    url.hash = hash
    window.history.replaceState(window.history.state, '', url)
  }, [layers, visible, place, selection, compare])

  // "/" jumps to the address search, unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      const search = document.getElementById('address-search')
      if (!(search instanceof HTMLInputElement)) return
      event.preventDefault()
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
    if (next !== null) {
      setNarrowTab('evidence')
      setSheet((prev) => (prev === 'peek' ? 'half' : prev))
    }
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

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto]">
      <header className="relative z-20 grid h-14 grid-cols-[320px_minmax(0,1fr)_minmax(360px,auto)] items-center border-b bg-background max-[900px]:flex max-[900px]:h-auto max-[900px]:flex-wrap max-[900px]:justify-between max-[900px]:gap-2 max-[900px]:py-2">
        <div className="flex min-w-0 items-center gap-2.5 px-4 max-[900px]:pr-14">
          <LogoMark />
          <div className="flex min-w-0 flex-col">
            <h1 className="text-[15px] leading-[19px] font-semibold">Land Check</h1>
            <p className="truncate text-xs leading-4 text-muted-foreground">
              Pilot: Pechea, Galați County. Screening only.
            </p>
          </div>
        </div>
        {/* Address search goes here (#70). */}
        <div className="relative min-w-0 px-4" data-tour="search">
          <SearchBox
            onFound={selectPlace}
            onMiss={clearSearchedPlace}
            hasData={
              layers ? (lng, lat) => layers.some((layer) => covers(layer.coverage, lng, lat)) : undefined
            }
          />
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3 px-4">
          {/* Below 900 px the header wraps, and the gear stays at the top right. */}
          <div className="max-[900px]:absolute max-[900px]:top-2 max-[900px]:right-3">
            <Settings
              remind={guide.remind}
              onRemind={guide.setRemind}
              onOpenGuide={guide.open}
              saved={guide.saved}
            />
          </div>
          {account && (
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[12.5px] text-ink-2" title={account.name || undefined}>
                <span className="sr-only">Signed in as </span>
                {account.email}
              </span>
              <Button variant="ghost" size="sm" onClick={onSignOut}>
                <LogOutIcon aria-hidden="true" />
                Sign out
              </Button>
              {signOutFailed && (
                <span role="alert" className="text-[12px] whitespace-nowrap text-danger">
                  Sign-out failed. Try again.
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Below 900 px the map sits above a sheet that holds the switch and one panel. The map
          runs 16 px under the sheet's rounded top. The sheet's three sizes are the third row's
          height (sheet.ts), and the map shrinks with it, so its credits stay in view. */}
      <div
        className={cn(
          'sheet-area grid min-h-0 grid-cols-[320px_minmax(0,1fr)_360px] max-[900px]:grid-cols-1',
          SHEET_ROWS[sheet],
        )}
        data-sheet={sheet}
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
            'min-h-0 border-r max-[900px]:z-10 max-[900px]:col-start-1 max-[900px]:row-start-3 max-[900px]:overflow-hidden max-[900px]:border-r-0 max-[900px]:bg-background',
            'panel-enter',
            narrowTab !== 'layers' && 'max-[900px]:hidden',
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
                ? () => setCompare((prev) => (prev ? null : defaultPair(layers, visible)))
                : undefined
            }
            picked={pickedYears}
            onPick={(id, layerId) => setPickedYears((prev) => ({ ...prev, [id]: layerId }))}
          />
        </div>
        <main
          aria-label="Map"
          data-tour="map"
          className="relative isolate min-h-0 min-w-0 overflow-hidden max-[900px]:col-start-1 max-[900px]:row-start-1 max-[900px]:-mb-4"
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
          {selection === null && compare === null && layers !== null && layers.length > 0 && (
            <p className="map-hint pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-lg border bg-background/95 px-3 py-2 text-[12.5px] leading-[18px] text-ink-2 shadow-md">
              <MousePointerClickIcon aria-hidden="true" className="size-4 shrink-0" />
              Click any place on the map, or search an address, to see what each source recorded there.
            </p>
          )}
          {isSample && (
            // The layer panel announces sample data. This only marks the map.
            <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10 rounded-md border-2 border-dashed border-sample">
              <span className="absolute top-2 left-1/2 -translate-x-1/2 rounded bg-sample px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
                SAMPLE DATA
              </span>
            </div>
          )}
        </main>
        <div
          className={cn(
            'min-h-0 border-l max-[900px]:z-10 max-[900px]:col-start-1 max-[900px]:row-start-3 max-[900px]:overflow-hidden max-[900px]:border-l-0 max-[900px]:bg-background',
            'panel-enter',
            narrowTab !== 'evidence' && 'max-[900px]:hidden',
          )}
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
            onClear={() => select(null)}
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
      </div>

      <footer data-tour="limits" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t bg-background px-4 py-2">
        <p className="flex items-center gap-2 text-[13px] leading-[18px] text-ink-2">
          <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
          {DISCLAIMER}
        </p>
        <Methodology layers={layers ?? []} />
      </footer>
      {guide.step !== null && (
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
