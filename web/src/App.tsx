import { useCallback, useEffect, useState } from 'react'
import { InfoIcon, LogOutIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { EvidencePanel } from './EvidencePanel'
import { ExportPdf } from './ExportPdf'
import { MapView } from './MapView'
import { Methodology } from './Methodology'
import { SearchBox } from './SearchBox'
import type { FoundPlace } from './SearchBox'
import { DISCLAIMER } from './copy'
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

function Workspace({ account, onSignOut, signOutFailed, onAuthError }: WorkspaceProps) {
  const [health, setHealth] = useState<Health | null>(null)
  const [layers, setLayers] = useState<Layer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  // Layers whose loaded tiles hold a zone drawn grey, so the legend can name that grey.
  const [unclassified, setUnclassified] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<Selection | null>(null)
  // Where the user last clicked. In a large zone, other layers differ from place to place.
  const [place, setPlace] = useState<Place | null>(null)
  const [evidence, setEvidence] = useState<Evidence>({ status: 'idle' })
  const [retryCount, setRetryCount] = useState(0)
    // Where address search last sent the map. A new object each time, so the map moves again.
  const [flyTo, setFlyTo] = useState<{ lng: number; lat: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    // The layer list drives the panel. Its failure is the error the user sees.
    getLayers()
      .then((response) => {
        if (cancelled) return
        // The zones themselves come as vector tiles, which the map loads for the area on screen.
        setLayers(response.layers)
        setVisible(Object.fromEntries(response.layers.map((layer) => [layer.id, layer.default_visible])))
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
  }, [onAuthError])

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
  // Loading starts in the event that causes it, not in the effect.
  // Clicking what is already selected changes nothing, so it must not start loading.
  // `at` is where in a zone the user clicked. A point is its own place.
  const select = (next: Selection | null, at: Place | null = null) => {
    setPlace(next?.kind === 'point' ? { lng: next.lng, lat: next.lat } : at)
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
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] max-[900px]:h-auto">
      <header className="relative z-20 grid h-14 grid-cols-[320px_minmax(0,1fr)_minmax(360px,auto)] items-center border-b bg-background max-[900px]:flex max-[900px]:h-auto max-[900px]:flex-wrap max-[900px]:justify-between max-[900px]:gap-2 max-[900px]:py-2">
        <div className="flex min-w-0 items-center gap-2.5 px-4">
          <LogoMark />
          <div className="flex min-w-0 flex-col">
            <h1 className="text-[15px] leading-[19px] font-semibold">Land Check</h1>
            <p className="truncate text-xs leading-4 text-muted-foreground">
              Pilot: Pechea, Galați County. Screening only.
            </p>
          </div>
        </div>
        {/* Address search goes here (#70). */}
        <div className="relative min-w-0 px-4">
          <SearchBox onFound={selectPlace} onMiss={clearSearchedPlace} />
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3 px-4">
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

      <div className="grid min-h-0 grid-cols-[320px_minmax(0,1fr)_360px] max-[900px]:grid-cols-1">
        <div className="min-h-0 border-r max-[900px]:order-3 max-[900px]:border-t max-[900px]:border-r-0">
          <LayerPanel
            health={health}
            layers={layers}
            error={error}
            visible={visible}
            failed={failed}
            loading={loading}
            unclassified={unclassified}
            onToggle={setLayerVisible}
          />
        </div>
        <main
          aria-label="Map"
          className="relative min-h-0 min-w-0 overflow-hidden max-[900px]:order-1 max-[900px]:h-[60vh]"
        >
          <MapView
            layers={layers ?? []}
            visible={visible}
            selectedId={selectedId}
            point={selection?.kind === 'point' ? selection : null}
            flyTo={flyTo}
            onSelect={(id, layerId, at) => select({ kind: 'zone', id, layerId }, at)}
            onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
            onLayerError={markLayerFailed}
            onLayerLoading={setLayerLoading}
            loadingTitles={loadingTitles}
            onUnclassified={setLayerUnclassified}
          />
          {isSample && (
            // The layer panel announces sample data. This only marks the map.
            <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10 rounded-md border-2 border-dashed border-sample">
              <span className="absolute top-2 left-1/2 -translate-x-1/2 rounded bg-sample px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
                SAMPLE DATA
              </span>
            </div>
          )}
        </main>
        <div className="min-h-0 border-l max-[900px]:order-2 max-[900px]:border-t max-[900px]:border-l-0">
          <EvidencePanel
            evidence={shownEvidence}
            layers={layers ?? []}
            visible={visible}
            failed={failed}
            place={selection?.kind === 'point' ? selection : null}
            placeLabel={selection?.kind === 'point' ? selection.label : undefined}
            onRetry={retryEvidence}
            onClear={() => select(null)}
            actions={
              place &&
              (shownEvidence.status === 'loaded' || shownEvidence.status === 'point') &&
              layers?.some((layer) => visible[layer.id]) && (
                <ExportPdf
                  place={place}
                  address={selection?.kind === 'point' ? selection.label : null}
                  zone={shownEvidence.status === 'loaded' ? shownEvidence.zone : null}
                  layers={layers}
                  visible={visible}
                  onAuthError={onAuthError}
                />
              )
            }
          />
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t bg-background px-4 py-2">
        <p className="flex items-center gap-2 text-[13px] leading-[18px] text-ink-2">
          <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
          {DISCLAIMER}
        </p>
        <Methodology layers={layers ?? []} />
      </footer>
      <span id={NEW_TAB_NOTE_ID} hidden>
        Opens in a new tab
      </span>
    </div>
  )
}
