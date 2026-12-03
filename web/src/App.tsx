import { useEffect, useRef, useState } from 'react'
import { getHealth, getLayers, getZones, getZone, getZonesAt } from './api'
import { LayerPanel } from './LayerPanel'
import { EvidencePanel } from './EvidencePanel'
import { MapView } from './MapView'
import { Methodology } from './Methodology'
import { DISCLAIMER } from './copy'
import type { Evidence, Health, Layer, Selection, Zone } from './types'
import { bboxOf } from './geo'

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
  // such as a grid of thousands of cells, costs nothing until someone asks for it (#79).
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

  return (
    <div className="app">
      <LayerPanel
        health={health}
        layers={layers}
        error={error}
        visible={visible}
        failed={failed}
        onToggle={setLayerVisible}
      />
      <MapView
        layers={layers ?? []}
        zones={zones}
        visible={visible}
        selectedId={selectedId}
        point={selection?.kind === 'point' ? selection : null}
        onSelect={(id) => select(id === null ? null : { kind: 'zone', id })}
        onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
      />
      <EvidencePanel
        evidence={shownEvidence}
        layers={layers ?? []}
        visible={visible}
        failed={failed}
        onRetry={retryEvidence}
        onClear={() => select(null)}
      />
      <footer className="app-footer">
        <p>{DISCLAIMER}</p>
        <Methodology layers={layers ?? []} />
      </footer>
    </div>
  )
}
