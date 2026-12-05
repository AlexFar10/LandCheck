import { useEffect, useState } from 'react'
import { getHealth, getLayers, getZone, getZonesAt } from './api'
import { LayerPanel } from './LayerPanel'
import { Legend } from './Legend'
import { EvidencePanel } from './EvidencePanel'
import { MapView } from './MapView'
import { Methodology } from './Methodology'
import { SearchBox } from './SearchBox'
import type { FoundPlace } from './SearchBox'
import { DISCLAIMER } from './copy'
import type { Evidence, Health, Layer, Selection } from './types'

function sameSelection(a: Selection | null, b: Selection | null): boolean {
  if (a?.kind === 'zone' && b?.kind === 'zone') return a.id === b.id
  if (a?.kind === 'point' && b?.kind === 'point') return a.lng === b.lng && a.lat === b.lat
  return a === b
}

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [layers, setLayers] = useState<Layer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  // Layers whose loaded tiles hold a zone drawn grey, so the legend can name that grey.
  const [unclassified, setUnclassified] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<Selection | null>(null)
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

  // One broken layer must not hide the others. It shows as not assessed.
  const markLayerFailed = (id: string) => {
    setFailed((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }

  return (
    <div className="app">
      <LayerPanel
        health={health}
        layers={layers}
        error={error}
        visible={visible}
        failed={failed}
        loading={loading}
        onToggle={setLayerVisible}
      />
      <div className="map-area">
        <MapView
          layers={layers ?? []}
          visible={visible}
          selectedId={selectedId}
          point={selection?.kind === 'point' ? selection : null}
          flyTo={flyTo}
          onSelect={(id, layerId) => select({ kind: 'zone', id, layerId })}
          onSelectPoint={(lng, lat) => select({ kind: 'point', lng, lat })}
          onLayerError={markLayerFailed}
          onLayerLoading={setLayerLoading}
          loadingTitles={loadingTitles}
          onUnclassified={setLayerUnclassified}
        />
        <Legend layers={layers ?? []} visible={visible} unclassified={unclassified} />
      </div>
      <div className="side-column">
        <SearchBox onFound={selectPlace} onMiss={clearSearchedPlace} />
        <EvidencePanel
          evidence={shownEvidence}
          layers={layers ?? []}
          visible={visible}
          failed={failed}
          placeLabel={selection?.kind === 'point' ? selection.label : undefined}
          onRetry={retryEvidence}
          onClear={() => select(null)}
        />
      </div>
      <footer className="app-footer">
        <p>{DISCLAIMER}</p>
        <Methodology layers={layers ?? []} />
      </footer>
    </div>
  )
}
