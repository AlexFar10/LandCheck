import { displayValue } from './format'
import type { CoverageStatus, Evidence, ZoneDetail } from './types'

// PRD Section 10.3 wording. A Record needs a key for every status, so the
// compiler complains if a new status is added without a message.
const STATUS_MESSAGE: Record<CoverageStatus, (date: string) => string> = {
  observed: (date) => `Flooding observed on ${date}.`,
  not_observed: () =>
    'No flooding mapped in this acquisition. This does not mean the area is safe.',
  no_coverage: () => 'No data for this area. This does not mean the area is safe.',
  not_assessed: () => 'This layer has not been assessed here.',
}

interface Props {
  evidence: Evidence
  onRetry: () => void
}

export function EvidencePanel({ evidence, onRetry }: Props) {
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
        </div>
      )}
    </aside>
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
        {STATUS_MESSAGE[p.coverage_status](p.observation_date)}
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