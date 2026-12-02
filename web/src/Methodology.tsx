import { useEffect, useRef, useState } from 'react'
import { DISCLAIMER } from './copy'
import { displayValue } from './format'
import { isCemsReference } from './legendStyle'
import type { Layer } from './types'

/** Button and dialog that explain where the data comes from and what it cannot show (FR-22).
 * Sources, dates, methods, limitations and citations come from the API. */
export function Methodology({ layers }: { layers: Layer[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    // showModal throws when the dialog is already open.
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])

  const hasCems = layers.some(isCemsReference)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Methodology and sources
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="methodology"
          aria-labelledby="methodology-heading"
          // Also runs when Escape closes the dialog.
          onClose={() => setOpen(false)}
        >
          <h2 id="methodology-heading">Methodology and sources</h2>
          <p>{DISCLAIMER}</p>

          <h3>How to read the map</h3>
          <dl>
            <dt>Observed</dt>
            <dd>The source mapped or measured something here.</dd>
            <dt>Not observed</dt>
            <dd>
              Inside the source's coverage, nothing was mapped in this acquisition. This does not mean
              the area is safe.
            </dd>
            <dt>No data</dt>
            <dd>Outside the source's coverage. This does not mean the area is safe.</dd>
            <dt>Not assessed</dt>
            <dd>The layer is not available here.</dd>
          </dl>

          {hasCems && (
            <>
              <h3>How the Copernicus EMS layers are prepared</h3>
              <ul>
                <li>The published packages are pinned by checksum. A changed package stops the process.</li>
                <li>Invalid shapes are repaired, and the repairs and area change are recorded.</li>
                <li>
                  A layer covers the area where the mapped area of interest and the satellite image
                  overlap.
                </li>
                <li>No risk class, score or probability is calculated.</li>
              </ul>
            </>
          )}

          <h3>Layers</h3>
          {layers.length === 0 && <p>No layers available.</p>}
          {layers.map((layer) => (
            <section key={layer.id} aria-label={layer.title}>
              <h4>
                {layer.title}
                {layer.sample && <span className="badge">Sample</span>}
              </h4>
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
                <dt>Method</dt>
                <dd>
                  {layer.method_version} · dataset {layer.dataset_version}
                </dd>
                <dt>Citation</dt>
                <dd>{layer.attribution}</dd>
              </dl>
              <p>{layer.meaning}</p>
              <ul className="limitations">
                {layer.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </section>
          ))}

          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </dialog>
      )}
    </>
  )
}
