import type { ReactNode } from 'react'
import { Alert } from '@/components/ui/alert'
import { ExternalLink } from '@/components/ExternalLink'
import { AreaSwatch } from '@/components/Swatch'
import { LogoMark } from '@/components/LogoMark'
import { SourceTag } from '@/components/SourceTag'
import { StatusBadge } from '@/components/StatusBadge'
import { AREA_NOTE, DISCLAIMER } from './copy'
import {
  LayerWithoutZone,
  ModuleNotAssessed,
  ModuleSwitchedOff,
  ZoneEvidence,
} from './EvidencePanel'
import { groupByModule } from './evidence'
import { CoverageLegend } from './Legend'
import type { LayerEvidence, Report } from './prepareReport'
import { NO_SCORE_NOTE, summaryRows } from './reportSummary'
import { formatPlace } from './format'
import {
  UNCLASSIFIED_COLOR,
  drawsRaster,
  isGridLayer,
  isHatched,
  legendItems,
  outlineDashes,
} from './legendStyle'
import type { Layer } from './types'

/** The printed page (PRD LC-34): a header with the place and the disclaimer, a summary of every
 * visible layer, the map and its legend, each layer's evidence and the credits. Every value comes
 * from the API, as in the evidence panel.
 *
 * Its vertical spacing uses margins (`space-y-*`), not flex gaps, so it survives page breaks in
 * every browser. The side padding is in index.css, so the text keeps off the edge of the paper
 * even when the print settings have no margins (#151). */
export function ExportReport({ report }: { report: Report }) {
  const { place, address, evidence, layers, map } = report
  const dashes = outlineDashes(layers)
  const sample = evidence.some(({ layer }) => layer.sample)
  const credits = [...new Set(evidence.map(({ layer }) => layer.attribution))]
  // Every module is in the report: a missing one could be read as "nothing found".
  const modulesWithoutEvidence = groupByModule(layers).filter(
    (group) => !evidence.some(({ layer }) => group.layers.includes(layer)),
  )

  return (
    <article aria-label="Evidence report" className="space-y-8 text-[13px] leading-5">
      <header className="space-y-4">
        <div className="flex items-center gap-3 border-b-2 border-foreground pb-3">
          <LogoMark />
          <h1 className="text-xl leading-7 font-semibold">Land Check evidence report</h1>
        </div>
        <dl className="grid grid-cols-[128px_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-lg border bg-subtle px-4 py-3 [&>dt]:text-ink-2">
          {address && (
            <>
              <dt>Address</dt>
              <dd>{address}</dd>
            </>
          )}
          <dt>Selected place</dt>
          <dd className="font-mono text-[12.5px]">{formatPlace(place)}</dd>
          <dt>Exported on</dt>
          <dd className="font-mono text-[12.5px]">{report.exportedOn}</dd>
          <dt>Layers in report</dt>
          <dd className="font-mono text-[12.5px]">{evidence.length}</dd>
        </dl>
        <div className="keep-together space-y-1.5 rounded-lg border border-l-4 border-l-foreground px-4 py-3">
          <p className="font-semibold">{DISCLAIMER}</p>
          <p className="text-ink-2">{AREA_NOTE}</p>
        </div>
      </header>

      {sample && (
        <Alert variant="sample" className="text-[13px]">
          SAMPLE DATA: this report holds invented data. It is not a real result.
        </Alert>
      )}

      <section aria-label="Summary" className="space-y-3">
        <SectionHeading number={1}>Summary</SectionHeading>
        <Summary evidence={evidence} layers={layers} />
        <p className="text-[12px] leading-[17px] text-ink-2">{NO_SCORE_NOTE}</p>
      </section>

      <section aria-label="Map" className="space-y-5">
        <SectionHeading number={2}>Map</SectionHeading>
        <figure className="space-y-2">
          <img
            src={map.image}
            alt="Map of the selected place with the visible layers"
            className="w-full rounded-md border"
          />
          <figcaption className="space-y-0.5 text-[12px] leading-[17px] text-ink-2">
            <p>
              The dot marks the selected place. The map is about {(map.widthM / 1000).toFixed(1)} km
              wide, north is up.
            </p>
            {map.basemap ? (
              <p>
                <OsmCredit />
              </p>
            ) : (
              <p>
                <strong className="text-[13px] text-foreground">
                  Basemap not available. Layers are drawn without it.
                </strong>
              </p>
            )}
          </figcaption>
        </figure>
        <div className="space-y-3">
          <h3 className="text-[13.5px] font-semibold">Legend</h3>
          {/* Above the layers, so a page break cannot leave it alone on the next page. */}
          <CoverageLegend />
          <div className="grid grid-cols-2 gap-x-8 gap-y-4">
            {evidence.map((item) => (
              <MapLegend key={item.layer.id} item={item} dash={dashes[item.layer.id]} />
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Evidence" className="space-y-4">
        <SectionHeading number={3}>Evidence by layer</SectionHeading>
        {evidence.map(({ layer, zones, status }) => (
          // One block per layer. Its zones are split by a line on each later zone's heading, so a
          // page never breaks between the line and the heading.
          <section
            key={layer.id}
            aria-label={layer.title}
            className="space-y-4 rounded-lg border px-5 py-4 [&>.keep-with-next~.keep-with-next]:border-t [&>.keep-with-next~.keep-with-next]:pt-4"
          >
            {zones.map((zone) => (
              <ZoneEvidence key={String(zone.id)} zone={zone} layers={layers} printed />
            ))}
            {zones.length === 0 && <LayerWithoutZone layer={layer} status={status} />}
          </section>
        ))}
        {modulesWithoutEvidence.map((group) => (
          <div key={group.title} className="keep-together">
            {group.layers.length === 0 ? (
              <ModuleNotAssessed title={group.title} />
            ) : (
              <ModuleSwitchedOff title={group.title} />
            )}
          </div>
        ))}
      </section>

      <section aria-label="Data credits" className="keep-together space-y-3">
        <SectionHeading number={4}>Data credits</SectionHeading>
        <ul className="list-disc space-y-1.5 pl-[18px] text-[12px] leading-[17px] text-ink-2">
          {credits.map((credit) => (
            <li key={credit}>{credit}</li>
          ))}
          {map.basemap && (
            <li>
              <OsmCredit />
            </li>
          )}
          {/* The provider credit of D-14. */}
          {address && (
            <li>Address search by OpenCage, using data © OpenStreetMap contributors (ODbL)</li>
          )}
        </ul>
      </section>
    </article>
  )
}

function SectionHeading({ number, children }: { number: number; children: ReactNode }) {
  return (
    <h2 className="flex items-baseline gap-2.5 border-b border-ink-2 pb-1.5 text-[15px] leading-5 font-semibold">
      <span aria-hidden="true" className="font-mono text-[12px] font-medium text-ink-2">
        {String(number).padStart(2, '0')}
      </span>
      {children}
    </h2>
  )
}

export function Summary({ evidence, layers }: { evidence: LayerEvidence[]; layers: Layer[] }) {
  return (
    <table
      aria-label="Summary by layer"
      className="w-full border-collapse text-left text-[12.5px] leading-[18px]"
    >
      <thead>
        <tr className="border-b border-ink-2 text-[11px] tracking-wider text-ink-2 uppercase">
          <th scope="col" className="w-[36%] py-2 pr-4 font-semibold">
            Layer
          </th>
          <th scope="col" className="py-2 pr-4 font-semibold">
            What the data shows
          </th>
          <th scope="col" className="w-[24%] py-2 font-semibold">
            Source
          </th>
        </tr>
      </thead>
      <tbody>
        {summaryRows(evidence, layers).map((row) => (
          <tr key={row.key} className="border-b border-border align-top">
            <th scope="row" className="py-2.5 pr-4 text-left font-medium">
              {row.module && (
                <span className="block text-[11px] font-normal text-ink-2">{row.module}</span>
              )}
              {row.title}
            </th>
            <td className="space-y-1.5 py-2.5 pr-4">
              {row.status && (
                <div>
                  <StatusBadge status={row.status} hazardType={row.hazardType} />
                </div>
              )}
              <p>{row.sentence}</p>
            </td>
            <td className="py-2.5">{row.source && <SourceTag item={row.source} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function OsmCredit() {
  return (
    <span>
      Basemap ©{' '}
      <ExternalLink href="https://www.openstreetmap.org/copyright">OpenStreetMap</ExternalLink>{' '}
      contributors
    </span>
  )
}

/** How the map shows a layer: at its source pixels, as grid cells, or as the source's polygons. */
function drawnAs(layer: Layer): string {
  if (drawsRaster(layer) && layer.raster)
    return `Drawn from the ${layer.raster.resolution_m} m source pixels`
  return isGridLayer(layer) ? 'Shown as 200 m cells' : 'Polygons as published by the source'
}

/** The colours of one layer. A raster names its pixel classes (PRD 12.10), not the cells' ones. */
function MapLegend({ item, dash }: { item: LayerEvidence; dash: number[] | null }) {
  const { layer, unclassified } = item
  const raster = drawsRaster(layer) ? layer.raster : null
  const entries = raster
    ? raster.classes.map(({ label, legend_label }) => ({
        label,
        color: layer.legend.find((e) => e.label === legend_label)?.color ?? UNCLASSIFIED_COLOR,
        faint: false, // raster.png draws every class at the same strength
      }))
    : legendItems(layer, unclassified).map((entry) => ({
        label: entry.label,
        color: entry.color,
        faint: entry.coverage_status === 'not_observed',
      }))
  return (
    <div className="keep-together space-y-1.5 text-[12.5px] leading-[18px]">
      <h4 className="font-medium">{layer.title}</h4>
      <ul aria-label={`Legend: ${layer.title}`} className="space-y-1">
        {entries.map((entry) => (
          <li key={entry.label} className="flex items-center gap-2">
            <AreaSwatch
              color={entry.color}
              dash={dash}
              faint={entry.faint}
              grid={isGridLayer(layer)}
              hatch={isHatched(layer)}
            />
            <span>{entry.label}</span>
          </li>
        ))}
      </ul>
      <p className="text-[12px] leading-[17px] text-ink-2">
        <span>{drawnAs(layer)}</span>. Source: {layer.source_name}.
      </p>
    </div>
  )
}
