import { ExternalLink } from '@/components/ExternalLink'
import { SourceTag } from '@/components/SourceTag'
import { StatusBadge } from '@/components/StatusBadge'
import { MODELLED_ZONE, isModelledZone } from '@/evidence'
import { cn } from '@/lib/utils'
import { displayValue } from './format'
import { isCemsReference } from './legendStyle'
import type { Layer } from './types'

const HEADING = 'text-[11.5px] font-semibold tracking-wider text-muted-foreground uppercase'
const DETAILS =
  'grid grid-cols-[72px_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[12.5px] leading-[18px] [&>dt]:text-muted-foreground [&>dd]:min-w-0 [&>dd]:break-words'

/** Where the data comes from and what it cannot show (FR-22): how to read the map, how the CEMS
 * layers are prepared, and each layer's source, date, method, limitations and citation, all from
 * the API. The Sources and method page shows it (#146). */
export function SourcesContent({ layers }: { layers: Layer[] }) {
  const hasCems = layers.some(isCemsReference)
  const modelled = layers.some((layer) => isModelledZone(layer.hazard_type))

  return (
    <div className="flex flex-col gap-5 text-[13px] leading-5">
      <section className="flex flex-col gap-2.5">
        <h3 className={HEADING}>How to read the map</h3>
        {/* The modelled-zone badges are wider than 112 px, so with them the badge column fits its widest badge. */}
        <dl
          className={cn(
            'grid items-start gap-2.5 text-ink-2',
            modelled ? 'grid-cols-[max-content_minmax(0,1fr)]' : 'grid-cols-[112px_minmax(0,1fr)]',
          )}
        >
          <dt>
            <StatusBadge status="observed" />
          </dt>
          <dd>The source mapped or measured something here.</dd>
          <dt>
            <StatusBadge status="not_observed" />
          </dt>
          <dd>
            Inside the source's coverage, nothing was mapped in this acquisition. This does not
            mean the area is safe.
          </dd>
          <dt>
            <StatusBadge status="no_coverage" />
          </dt>
          <dd>Outside the source's coverage. This does not mean the area is safe.</dd>
          <dt>
            <StatusBadge status="not_assessed" />
          </dt>
          <dd>The layer is not available here.</dd>
          {modelled && (
            <>
              <dt>
                <StatusBadge status="observed" hazardType={MODELLED_ZONE} />
              </dt>
              <dd>
                A modelled zone, such as the 1% flood zone: this place is inside the zone the source
                modelled. It is a model, not an observation.
              </dd>
              <dt>
                <StatusBadge status="not_observed" hazardType={MODELLED_ZONE} />
              </dt>
              <dd>
                Inside the source's coverage, but outside the modelled zone. This does not mean the
                area is safe. Where a source gives only its zones, as ANAR does, a place outside them shows No data.
              </dd>
            </>
          )}
        </dl>
      </section>

      {hasCems && (
        <section className="flex flex-col gap-2">
          <h3 className={HEADING}>How the Copernicus EMS layers are prepared</h3>
          <ul className="list-disc pl-[18px] text-ink-2">
            <li>The published packages are pinned by checksum. A changed package stops the process.</li>
            <li>Invalid shapes are repaired, and the repairs and area change are recorded.</li>
            <li>
              A layer covers the area where the mapped area of interest and the satellite image
              overlap.
            </li>
            <li>No risk class, score or probability is calculated.</li>
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className={HEADING}>Layers</h3>
        {layers.length === 0 && <p>No layers available.</p>}
        {layers.map((layer) => (
          <section
            key={layer.id}
            aria-label={layer.title}
            className="flex flex-col gap-2 rounded-lg border p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-[13.5px] font-medium">{layer.title}</h4>
              <SourceTag item={layer} />
            </div>
            <dl className={DETAILS}>
              <dt>Date</dt>
              <dd className="font-mono text-xs">{layer.observation_date}</dd>
              <dt>Sensor</dt>
              <dd>{displayValue(layer.sensor)}</dd>
              <dt>Source</dt>
              <dd>
                <ExternalLink href={layer.source_url}>{layer.source_name}</ExternalLink>
              </dd>
              <dt>Method</dt>
              <dd className="font-mono text-xs">
                {layer.method_version} · dataset {layer.dataset_version}
              </dd>
              <dt>Citation</dt>
              <dd>{layer.attribution}</dd>
            </dl>
            <p className="text-[12.5px] leading-[18px]">{layer.meaning}</p>
            <ul className="list-disc pl-4 text-[12.5px] leading-[18px] text-ink-2">
              {layer.limitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </div>
  )
}
