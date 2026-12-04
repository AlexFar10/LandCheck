import { displayValue } from './format'
import { isCemsReference } from './legendStyle'
import type { Health, Layer } from './types'

interface Props {
  health: Health | null
  layers: Layer[] | null
  error: string | null
  visible: Record<string, boolean>
  failed?: Record<string, boolean>
  /** Visible layers whose map tiles are still arriving. */
  loading?: Record<string, boolean>
  onToggle: (layerId: string, show: boolean) => void
}

export function LayerPanel({
  health,
  layers,
  error,
  visible,
  failed = {},
  loading = {},
  onToggle,
}: Props) {
  const isSample = health?.sample === true || layers?.some((layer) => layer.sample) === true
  return (
    <aside className="panel layers-panel">
      <h1>Land Check</h1>
      <p className="lede">Pilot: Pechea, Galați County. Screening only.</p>

      {isSample && (
        <p className="sample-banner" role="status">
          SAMPLE DATA: the API is serving an invented fixture. Nothing shown is a real result.
        </p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {health && (
        <p className="meta">
          API {health.status} · v{health.version} · dataset {displayValue(health.dataset_id)}{' '}
          {displayValue(health.dataset_version)}
        </p>
      )}

      {layers === null && !error && <p>Loading layers…</p>}
      {layers?.length === 0 && <p>No layers available.</p>}

      {layers && layers.length > 0 && (
        <ul className="layers">
          {layers.map((layer) => (
            <li key={layer.id}>
              <label className="layer-toggle">
                <input
                  type="checkbox"
                  checked={visible[layer.id] ?? false}
                  onChange={(e) => onToggle(layer.id, e.target.checked)}
                />
                <strong>{layer.title}</strong>
              </label>
              {layer.sample ? (
                <span className="badge">Sample</span>
              ) : (
                <span className="tag">
                  {isCemsReference(layer) ? 'CEMS reference' : 'Land Check analysis'}
                </span>
              )}
              {visible[layer.id] && loading[layer.id] && !failed[layer.id] && (
                <p className="layer-loading" role="status">
                  <span className="spinner" aria-hidden="true" />
                  Loading map data…
                </p>
              )}
              {failed[layer.id] && (
                <p className="error" role="alert">
                  This layer could not be loaded.
                </p>
              )}
              <dl>
                <dt>Date</dt>
                <dd>{layer.observation_date}</dd>
                <dt>Sensor</dt>
                <dd>{displayValue(layer.sensor)}</dd>
                <dt>Source</dt>
                <dd>
                  <a href={layer.source_url} target="_blank" rel="noopener noreferrer">
                    {layer.source_name}
                  </a>
                </dd>
                <dt>Features</dt>
                <dd>{layer.feature_count}</dd>
                <dt>Method</dt>
                <dd>
                  {layer.method_version} · dataset {layer.dataset_version}
                </dd>
              </dl>
              <p>{layer.meaning}</p>
              <ul className="limitations">
                {layer.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
