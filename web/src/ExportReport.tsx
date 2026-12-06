import { Alert } from '@/components/ui/alert'
import { ExternalLink } from '@/components/ExternalLink'
import { AreaSwatch } from '@/components/Swatch'
import { LogoMark } from '@/components/LogoMark'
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
import { formatPlace } from './format'
import {
  UNCLASSIFIED_COLOR,
  drawsRaster,
  isGridLayer,
  legendItems,
  outlineDashes,
} from './legendStyle'
import type { Layer } from './types'

const HEADING = 'text-[15px] leading-5 font-semibold'

/** The printed page (PRD LC-34): the map, its legend, the evidence of each visible layer, the
 * credits and the disclaimer. Every value comes from the API, as in the evidence panel. */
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
    <article aria-label="Evidence report" className="flex flex-col gap-5 text-[13px] leading-5">
      <header className="flex flex-col gap-2 border-b pb-3">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <h1 className="text-lg font-semibold">Land Check evidence</h1>
        </div>
        <dl className="grid grid-cols-[108px_minmax(0,1fr)] gap-x-3 gap-y-0.5 [&>dt]:text-muted-foreground">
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
        </dl>
        <p>{AREA_NOTE}</p>
        <p className="font-medium">{DISCLAIMER}</p>
      </header>

      {sample && (
        <Alert variant="sample" className="text-[13px]">
          SAMPLE DATA: this report holds invented data. It is not a real result.
        </Alert>
      )}

      <section aria-label="Map" className="flex flex-col gap-3">
        <figure className="flex flex-col gap-1.5">
          <img
            src={map.image}
            alt="Map of the selected place with the visible layers"
            className="w-full border"
          />
          <figcaption className="flex flex-col text-[12px] leading-[17px] text-ink-2">
            <span>
              The dot marks the selected place. The map is about {(map.widthM / 1000).toFixed(1)} km
              wide, north is up.
            </span>
            {map.basemap ? (
              <OsmCredit />
            ) : (
              <strong className="text-[13px] text-foreground">
                Basemap not available. Layers are drawn without it.
              </strong>
            )}
          </figcaption>
        </figure>
        <h2 className={HEADING}>Legend</h2>
        {evidence.map((item) => (
          <MapLegend key={item.layer.id} item={item} dash={dashes[item.layer.id]} />
        ))}
        <CoverageLegend />
      </section>

      <section aria-label="Evidence" className="flex flex-col gap-5">
        <h2 className={HEADING}>Evidence for the selected place</h2>
        {evidence.map(({ layer, zones, status }) => (
          // The line is on the zone's heading, not on this section: a border here would let the
          // page break between the line and the heading.
          <section
            key={layer.id}
            aria-label={layer.title}
            className="flex flex-col gap-4 [&>.keep-with-next]:border-t [&>.keep-with-next]:pt-4"
          >
            {zones.map((zone) => (
              <ZoneEvidence key={String(zone.id)} zone={zone} layers={layers} expanded />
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

      <section aria-label="Data credits" className="keep-together flex flex-col gap-2 border-t pt-4">
        <h2 className={HEADING}>Data credits</h2>
        <ul className="list-disc pl-[18px] text-[12px] leading-[17px] text-ink-2">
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
        {/* In the credits' section, so it is never alone on the last page. */}
        <p className="mt-2 border-t pt-3 font-medium">{DISCLAIMER}</p>
      </section>
    </article>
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
    <div className="keep-together flex flex-col gap-1 text-[12.5px] leading-[18px]">
      <h3 className="font-medium">{layer.title}</h3>
      <ul aria-label={`Legend: ${layer.title}`} className="flex flex-col gap-1">
        {entries.map((entry) => (
          <li key={entry.label} className="flex items-center gap-2">
            <AreaSwatch color={entry.color} dash={dash} faint={entry.faint} grid={isGridLayer(layer)} />
            <span>{entry.label}</span>
          </li>
        ))}
      </ul>
      <p className="text-ink-2">
        <span>{drawnAs(layer)}</span>. Source: {layer.source_name}.
      </p>
    </div>
  )
}
