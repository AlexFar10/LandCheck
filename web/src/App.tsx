import { useEffect, useState } from 'react'
import { getHealth, getLayers, getZones, getZone } from './api'
import { LayerPanel } from './LayerPanel'
import { EvidencePanel } from './EvidencePanel'
import { MapView } from './MapView'
import { Methodology } from './Methodology'
import { DISCLAIMER } from './copy'
import type { Evidence, Health, Layer, Zone } from './types'
import { bboxOf } from './geo'

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [layers, setLayers] = useState<Layer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zones, setZones] = useState<Record<string, Zone[]>>({})
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [evidence, setEvidence] = useState<Evidence>({ status: 'idle' })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    // The layer list drives the panel. Its failure is the error the user sees.
    getLayers()
      .then(async (response) => {
        if (cancelled) return
        setLayers(response.layers)
        setVisible(Object.fromEntries(response.layers.map((layer) => [layer.id, layer.default_visible])))
        // One request per layer, all at the same time.
        const results = await Promise.all(
          response.layers.map((layer) => getZones(bboxOf(layer.coverage), layer.id)),
        )
        if (cancelled) return
        setZones(
          Object.fromEntries(response.layers.map((layer, i) => [layer.id, results[i].features])),
        )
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

  useEffect(() => {
    if (selectedId === null) return
    let cancelled = false
    getZone(selectedId)
      .then((zone) => {
        if (!cancelled) setEvidence({ status: 'loaded', zone })
      })
      .catch(() => {
        if (!cancelled) setEvidence({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [selectedId, retryCount])
  // Loading starts in the event that causes it, not in the effect.
  // Clicking the zone that is already selected changes nothing, so it must not start loading.
  const selectZone = (id: string | null) => {
    if (id === selectedId) return
    setSelectedId(id)
    if (id !== null) setEvidence({ status: 'loading' })
  }

  const retryEvidence = () => {
    setEvidence({ status: 'loading' })
    setRetryCount((n) => n + 1)
  }

  // With nothing selected the panel is always idle, whatever the last request did.
  const shownEvidence: Evidence = selectedId === null ? { status: 'idle' } : evidence
  
  // Sets the state the checkbox asks for instead of flipping it, so a repeated event is harmless.
  const setLayerVisible = (id: string, show: boolean) => {
    setVisible((prev) => (prev[id] === show ? prev : { ...prev, [id]: show }))
    if (!show && zones[id]?.some((zone) => String(zone.id) === selectedId)) setSelectedId(null)
  }

  return (
    <div className="app">
      <LayerPanel
        health={health}
        layers={layers}
        error={error}
        visible={visible}
        onToggle={setLayerVisible}
      />
      <MapView
        layers={layers ?? []}
        zones={zones}
        visible={visible}
        selectedId={selectedId}
        onSelect={selectZone}
      />
      <EvidencePanel evidence={shownEvidence} onRetry={retryEvidence} />
      <footer className="app-footer">
        <p>{DISCLAIMER}</p>
        <Methodology layers={layers ?? []} />
      </footer>
    </div>
  )
}
