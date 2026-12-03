import { useEffect, useRef, useState } from 'react'
import { InfoIcon } from 'lucide-react'
import { NEW_TAB_NOTE_ID } from '@/components/ExternalLink'
import { getHealth, getLayers, getZones, getZone, getZonesAt } from './api'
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

export default function App() {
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
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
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
  }, [])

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
        .catch(() => {
          // One broken layer must not hide the others. It shows as not assessed.
          if (mounted.current) setFailed((prev) => ({ ...prev, [layer.id]: true }))
        })
    }
  }, [layers, visible])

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
      .catch(() => {
        if (!cancelled) setEvidence({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [selection, retryCount])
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
      <header className="relative z-20 grid h-14 grid-cols-[320px_minmax(0,1fr)_360px] items-center border-b bg-background max-[900px]:flex max-[900px]:h-auto max-[900px]:flex-wrap max-[900px]:justify-between max-[900px]:gap-2 max-[900px]:py-2">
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
        {health && (
          <p className="flex items-center justify-end gap-2 px-4 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">
            <span aria-hidden="true" className="size-[7px] rounded-[2px] bg-ink-2" />
            API {health.status} · v{health.version} · dataset {displayValue(health.dataset_id)}{' '}
            {displayValue(health.dataset_version)}
          </p>
        )}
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

/** A map pin over a grid, the app's mark. */
function LogoMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="shrink-0">
      <rect x="0.5" y="0.5" width="25" height="25" rx="6" fill="var(--primary)" />
      <path d="M7 9.5h12M7 13h12M7 16.5h12M9.5 7v12M13 7v12M16.5 7v12" stroke="#fff" strokeOpacity="0.28" />
      <rect x="13" y="9.5" width="3.5" height="3.5" fill="#1d4ed8" />
      <rect x="13" y="9.5" width="3.5" height="3.5" fill="none" stroke="#fff" strokeWidth="1" />
    </svg>
  )
}
