import { useState } from 'react'
import { BookOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { ExternalLink } from '@/components/ExternalLink'
import { SourceTag } from '@/components/SourceTag'
import { StatusBadge } from '@/components/StatusBadge'
import { DISCLAIMER } from './copy'
import { displayValue } from './format'
import { isCemsReference } from './legendStyle'
import type { Layer } from './types'

const HEADING = 'text-[11.5px] font-semibold tracking-wider text-muted-foreground uppercase'
const DETAILS =
  'grid grid-cols-[72px_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[12.5px] leading-[18px] [&>dt]:text-muted-foreground [&>dd]:min-w-0 [&>dd]:break-words'

/** Button and dialog that explain where the data comes from and what it cannot show (FR-22).
 * Sources, dates, methods, limitations and citations come from the API. */
export function Methodology({ layers }: { layers: Layer[] }) {
  // Opened by a plain button, so a second click keeps it open instead of toggling it.
  const [open, setOpen] = useState(false)
  const hasCems = layers.some(isCemsReference)

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <BookOpenIcon aria-hidden="true" />
        Methodology and sources
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <div className="flex flex-col gap-1 border-b px-5 py-4">
            <DialogTitle>Methodology and sources</DialogTitle>
            <DialogDescription>{DISCLAIMER}</DialogDescription>
          </div>

          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-5 py-4 text-[13px] leading-5">
            <section className="flex flex-col gap-2.5">
              <h3 className={HEADING}>How to read the map</h3>
              <dl className="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-2.5 text-ink-2">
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

          <div className="flex justify-end border-t px-5 py-3">
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
