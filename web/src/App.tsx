import { useCallback, useEffect, useRef, useState } from 'react'
import { InfoIcon, LogOutIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NEW_TAB_NOTE_ID } from '@/components/ExternalLink'
import { LogoMark } from '@/components/LogoMark'
import {
  ApiError,
  getHealth,
  getLayers,
  getMe,
  getZones,
  getZone,
  getZonesAt,
  signOut,
  type Account,
} from './api'
import { SignIn } from './SignIn'
import { isSignInReason, type SignInReason } from './signInReason'
import { LayerPanel } from './LayerPanel'
import { Legend } from './Legend'
import { EvidencePanel } from './EvidencePanel'
import { MapView } from './MapView'
import { Methodology } from './Methodology'
import { DISCLAIMER } from './copy'
import type { Evidence, Health, Layer, Selection, Zone } from './types'
import { bboxOf } from './geo'
import { displayValue } from './format'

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

/** The outcome the sign-in callback put in the address, e.g. /?signin=not_allowed. */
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
        else if (err instanceof ApiError && err.status === 403)
          setAuth({ kind: 'signed_out', reason: 'not_allowed' })
        // Any other failure shows up again, with its message, when the app loads its layers.
        else setAuth({ kind: 'open' })
      })
    return () => {
      cancelled = true
    }
  }, [outcome])

  // A request that loses its session mid-use goes back to the sign-in screen.
  const onAuthError = useCallback((err: unknown): boolean => {
    if (!(err instanceof ApiError) || (err.status !== 401 && err.status !== 403)) return false
    setAuth({ kind: 'signed_out', reason: err.status === 403 ? 'not_allowed' : 'expired' })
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
  if (auth.kind === 'signed_out') return <SignIn reason={auth.reason} />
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
  const [zones, setZones] = useState<Record<string, Zone[]>>({})
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<Selection | null>(null)
  const [evidence, setEvidence] = useState<Evidence>({ status: 'idle' })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    // The layer list drives the panel. Its failure is the error the user sees.
    getLayers()
      .then((response) => {
        if (cancelled) return
        setLayers(response.layers)
        setVisible(Object.fromEntries(response.layers.map((layer) => [layer.id, layer.default_visible])))
      })
      .catch((err: unknown) => {
        if (cancelled || onAuthError(err)) return
        setError(err instanceof Error ? err.message : String(err))
      })
    // Health only adds the version line, so its failure is not shown separately.
    getHealth()
      .then((response) => {
        if (!cancelled) setHealth(response)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [onAuthError])

  // A layer's zones are requested the first time it is switched on, so a large hidden layer,
  // such as a grid of thousands of cells, costs nothing until someone asks for it.
  const requested = useRef(new Set<string>())
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    for (const layer of layers ?? []) {
      if (!visible[layer.id] || requested.current.has(layer.id)) continue
      requested.current.add(layer.id)
      getZones(bboxOf(layer.coverage), layer.id)
        .then((response) => {
          if (mounted.current) setZones((prev) => ({ ...prev, [layer.id]: response.features }))
        })
        .catch((err: unknown) => {
          if (!mounted.current || onAuthError(err)) return
          // One broken layer must not hide the others. It shows as not assessed.
          setFailed((prev) => ({ ...prev, [layer.id]: true }))
        })
    }
  }, [layers, visible, onAuthError])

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
  const select = (next: Selection | null) => {
    if (sameSelection(next, selection)) return
    setSelection(next)
    if (next !== null) setEvidence({ status: 'loading' })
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
    if (!show && zones[id]?.some((zone) => String(zone.id) === selectedId)) setSelection(null)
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
        <div className="min-w-0 px-4" />
        <div className="flex min-w-0 items-center justify-end gap-3 px-4">
          {health && (
            <p className="flex items-center gap-2 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">
              <span aria-hidden="true" className="size-[7px] rounded-[2px] bg-ink-2" />
              API {health.status} · v{health.version} · dataset {displayValue(health.dataset_id)}{' '}
              {displayValue(health.dataset_version)}
            </p>
          )}
          {account && (
            <div className="flex min-w-0 items-center gap-1.5 border-l pl-3">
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
            onToggle={setLayerVisible}
          />
        </div>
        <main
          aria-label="Map"
          className="relative min-h-0 min-w-0 overflow-hidden max-[900px]:order-1 max-[900px]:h-[60vh]"
        >
          <MapView
            layers={layers ?? []}
            zones={zones}
            visible={visible}
            selectedId={selectedId}
            point={selection?.kind === 'point' ? selection : null}
            onSelect={(id) => select(id === null ? null : { kind: 'zone', id })}
            onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
          />
          {isSample && (
            // The layer panel announces sample data. This only marks the map.
            <div aria-hidden="true" className="pointer-events-none absolute inset-1.5 z-10 rounded-md border-2 border-dashed border-sample">
              <span className="absolute top-2 left-1/2 -translate-x-1/2 rounded bg-sample px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
                SAMPLE DATA
              </span>
            </div>
          )}
          <div className="absolute top-3 left-3 z-10 max-h-full">
            <Legend layers={layers ?? []} visible={visible} zones={zones} />
          </div>
        </main>
        <div className="min-h-0 border-l max-[900px]:order-2 max-[900px]:border-t max-[900px]:border-l-0">
          <EvidencePanel
            evidence={shownEvidence}
            layers={layers ?? []}
            visible={visible}
            failed={failed}
            place={selection?.kind === 'point' ? selection : null}
            onRetry={retryEvidence}
            onClear={() => select(null)}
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
