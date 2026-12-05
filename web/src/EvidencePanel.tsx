import { displayValue } from './format'
import { MODULES, pointStatus, statusMessage } from './evidence'
import { AREA_NOTE } from './copy'
import type { CoverageStatus, Evidence, Layer, ZoneDetail, ZonesResponse } from './types'

interface Props {
  evidence: Evidence
  layers?: Layer[]
  visible?: Record<string, boolean>
  failed?: Record<string, boolean>
  /** The address found by address search, when that is how the point was chosen. */
  placeLabel?: string
  onRetry: () => void
  onClear?: () => void
}

export function EvidencePanel({
  evidence,
  layers = [],
  visible = {},
  failed = {},
  placeLabel,
  onRetry,
  onClear,
}: Props) {
  return (
    <aside className="panel evidence-panel" aria-labelledby="evidence-heading">
      <h2 id="evidence-heading">Evidence</h2>

      {evidence.status === 'error' ? (
        <div>
          <p className="error" role="alert">
            Evidence could not be loaded. Try again.
          </p>
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        // Screen readers announce changes in here, e.g. "Loading evidence...".
        <div aria-live="polite">
          {evidence.status === 'idle' && <p>Select a mapped area to see its evidence.</p>}
          {evidence.status === 'loading' && <p>Loading evidence...</p>}
          {evidence.status === 'loaded' && <ZoneEvidence zone={evidence.zone} />}
          {evidence.status === 'point' && (
            <>
              <AreaNote label={placeLabel} />
              <PointEvidence
                response={evidence.response}
                layers={layers}
                visible={visible}
                failed={failed}
              />
            </>
          )}
        </div>
      )}
      {evidence.status !== 'idle' && onClear && (
        <button type="button" onClick={onClear}>
          Clear selection
        </button>
      )}
    </aside>
  )
}

/** Says that the evidence is about the area, never about the exact property (issue #70). */
function AreaNote({ label }: { label?: string }) {
  return (
    <p className="area-note">
      {label && (
        <>
          Area around <strong>{label}</strong>.{' '}
        </>
      )}
      {AREA_NOTE}
    </p>
  )
}

function ZoneEvidence({ zone }: { zone: ZoneDetail }) {
  const p = zone.properties
  // 0 is a real measurement and is shown. Only null becomes "Not available".
  const measurement = p.measurement === null ? null : `${p.measurement} ${p.unit}`
  return (
    <>
      {p.sample && (
        <p className="sample-banner">
          SAMPLE DATA: this zone is invented for development. It is not a real result.
        </p>
      )}
      <p className="evidence-message">
        {statusMessage(p.hazard_type, p.coverage_status, p.observation_date)}
        {p.sample && <span className="badge">Sample</span>}
      </p>
      <dl className="evidence-details">
        <dt>Zone</dt>
        <dd>{String(zone.id)}</dd>
        <dt>Classification</dt>
        <dd>{displayValue(p.classification)}</dd>
        <dt>Measurement</dt>
        <dd>{displayValue(measurement)}</dd>
        <dt>Observed</dt>
        <dd>{p.observation_date}</dd>
        <dt>Source</dt>
        <dd>
          <a href={p.source_url} target="_blank" rel="noopener noreferrer">
            {p.source_name}
          </a>
        </dd>
        <dt>Method</dt>
        <dd>
          {p.method_version} · dataset {p.dataset_version}
        </dd>
      </dl>
      <p>{p.meaning}</p>
      <ul className="limitations">
        {p.limitations.map((limitation) => (
          <li key={limitation}>{limitation}</li>
        ))}
      </ul>
      <p className="meta">{p.attribution}</p>
    </>
  )
}

/** One message per visible layer, and one for each module that has no layer yet. */
function PointEvidence({
  response,
  layers,
  visible,
  failed,
}: {
  response: ZonesResponse
  layers: Layer[]
  visible: Record<string, boolean>
  failed: Record<string, boolean>
}) {
  const shown = layers.filter((layer) => visible[layer.id])
  const missing = MODULES.filter(
    (module) => !layers.some((layer) => layer.hazard_type === module.hazardType),
  )
  return (
    <>
      {layers.length > 0 && shown.length === 0 && (
        <p>Switch on a layer to see its evidence here.</p>
      )}
      {shown.map((layer) => {
        const status: CoverageStatus = failed[layer.id]
          ? 'not_assessed'
          : pointStatus(layer, response)
        return (
          <section key={layer.id} aria-label={layer.title}>
            <h3>
              {layer.title}
              {layer.sample && <span className="badge">Sample</span>}
            </h3>
            <p className="evidence-message">
              {statusMessage(layer.hazard_type, status, layer.observation_date)}
            </p>
            <p className="meta">
              {layer.observation_date} ·{' '}
              <a href={layer.source_url} target="_blank" rel="noopener noreferrer">
                {layer.source_name}
              </a>{' '}
              · {layer.method_version} · dataset {layer.dataset_version}
            </p>
          </section>
        )
      })}
      {missing.map((module) => (
        <section key={module.hazardType} aria-label={module.title}>
          <h3>{module.title}</h3>
          <p className="evidence-message">{statusMessage(module.hazardType, 'not_assessed', '')}</p>
        </section>
      ))}
    </>
  )
}
