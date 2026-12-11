import type { ReactNode } from 'react'
import { ArrowRightIcon, RotateCwIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Disclosure } from '@/components/Disclosure'
import { SourceTag } from '@/components/SourceTag'
import { StatusBadge } from '@/components/StatusBadge'
import { DISCLAIMER, MENU_COPY, SAMPLE_BANNER } from '../copy'
import { StatusGuide } from '../EvidencePanel'
import { SourcesContent } from '../Methodology'
import type { Page } from '../viewLink'
import type { LayerSeries } from '../series'
import type { Layer, SummaryResponse } from '../types'
import { BarList, Columns, Legend, SegmentedBar, TableView, type Mark } from './charts'
import { formatShare } from './chartMath'
import {
  PAGE_TITLE,
  areaNote,
  byDate,
  cellsOf,
  formatCount,
  formatHa,
  formatMeasure,
  isEgmsCellMedian,
  isGrid,
  joinFigures,
  ofHazard,
  vegetationSeries,
  zoneNoun,
  type Figures,
} from './data'

/** The summary request, as the app holds it. */
export type SummaryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; summary: SummaryResponse }


interface Props {
  page: Page
  layers: Layer[] | null
  layersError: string | null
  summary: SummaryState
  onRetry: () => void
  onPage: (page: Page | 'map') => void
}

const EYEBROW = 'text-[11px] font-semibold tracking-wider text-muted-foreground uppercase'
const BODY = 'text-[13px] leading-5 text-ink-2'
const INK_2 = 'var(--color-ink-2)'

/** The Overview and section pages from Stefana's mockups (#146). Every figure comes from
 * GET /api/v1/summary and every text about a layer from GET /api/v1/layers. */
export function SectionPage({ page, layers, layersError, summary, onRetry, onPage }: Props) {
  const title = PAGE_TITLE[page]
  const loaded = summary.status === 'loaded' ? summary.summary : null
  // The Sources page needs only the layers, so it does not wait for the figures.
  const needsFigures = page !== 'sources'

  let body: ReactNode
  if (layersError) body = <Failed message={layersError} />
  else if (needsFigures && summary.status === 'error') body = <Failed message={summary.message} onRetry={onRetry} />
  else if (layers === null || (needsFigures && loaded === null)) body = <p className={BODY}>Loading the figures…</p>
  else if (page === 'sources') body = <SourcesPage layers={layers} />
  else {
    const figures = joinFigures(layers, loaded!)
    body =
      page === 'overview' ? (
        <OverviewPage figures={figures} layers={layers} onPage={onPage} />
      ) : page === 'flood' ? (
        <FloodPage figures={figures} onPage={onPage} />
      ) : page === 'ground' ? (
        <GroundPage figures={figures} />
      ) : (
        <VegetationPage figures={figures} layers={layers} />
      )
  }

  const sample = loaded?.sample === true || layers?.some((layer) => layer.sample) === true
  return (
    <main
      aria-label={title}
      className="col-start-2 row-start-1 min-h-0 overflow-y-auto bg-subtle max-[900px]:col-start-1 max-[900px]:row-start-2"
    >
      <div className="fade-in mx-auto flex max-w-[1080px] flex-col gap-5 px-8 py-7 max-[900px]:px-4 max-[900px]:py-5">
        <header className="flex flex-col gap-1">
          <p className={EYEBROW}>
            {MENU_COPY.pilotLabel}: {MENU_COPY.pilotName}
            {loaded && <> · dataset {loaded.dataset_version}</>}
          </p>
          <h2 className="text-[22px] leading-7 font-semibold">{title}</h2>
        </header>
        {sample && (
          <Alert variant="sample" role="status" className="text-[13px]">
            {SAMPLE_BANNER}
          </Alert>
        )}
        {body}
        <p className="flex gap-2 border-t pt-4 text-[12px] leading-[17px] text-muted-foreground">{DISCLAIMER}</p>
      </div>
    </main>
  )
}

function Failed({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert variant="destructive" role="alert" className="text-[13px]">
      <p>{message}</p>
      {onRetry && (
        <div>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCwIcon aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
    </Alert>
  )
}

function Card({
  title,
  action,
  children,
  className,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section aria-label={title} className={`flex flex-col gap-3.5 rounded-xl border bg-background p-5 ${className ?? ''}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] leading-5 font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function OpenPage({ page, onPage, label }: { page: Page | 'map'; onPage: Props['onPage']; label?: string }) {
  return (
    <Button variant="ghost" size="sm" onClick={() => onPage(page)}>
      {label ?? `Open ${PAGE_TITLE[page]}`}
      <ArrowRightIcon aria-hidden="true" />
    </Button>
  )
}

/** A module the dataset has no layer for. Never shown as empty or as zero (rule 1). */
function NotAssessed({ what }: { what: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status="not_assessed" />
      <span className={BODY}>No {what} layer is served, so it is not assessed.</span>
    </div>
  )
}

/** The colour the map gives the layer's mapped zones, so a page and the map agree. */
function markColor(layer: Layer): string {
  const entry = layer.legend.find((e) => e.coverage_status !== 'not_observed')
  return entry?.color ?? INK_2
}

/** Title, date and tag of a layer, as in the layer card. */
function LayerLine({ layer }: { layer: Layer }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-[13px] leading-[18px] font-medium">{layer.title}</span>
      <SourceTag item={layer} />
    </span>
  )
}

function AboutLayers({ figures }: { figures: Figures[] }) {
  return (
    <div className="flex flex-col gap-1">
      {figures.map(({ layer }) => (
        <Disclosure key={layer.id} label={layer.title}>
          <div className="flex flex-col gap-2 pb-2 pl-4.5 text-[12.5px] leading-[18px] text-ink-2">
            <p>{layer.meaning}</p>
            <ul className="list-disc pl-4">
              {layer.limitations.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
            <p className="font-mono text-[11.5px] text-muted-foreground">
              {layer.source_name} · {layer.observation_date} · {layer.method_version} · dataset {layer.dataset_version}
            </p>
          </div>
        </Disclosure>
      ))}
    </div>
  )
}

/** One bar per source flood layer, in the colour the map gives its mapped zones, so page and map
 * agree. Only layers mapped as areas: a grid layer has no hectare total (isGrid). */
function floodMarks(figures: Figures[]): Mark[] {
  return figures.map(({ layer, summary }) => ({
    key: layer.id,
    label: layer.title,
    value: summary.observed_area_ha,
    valueText: formatHa(summary.observed_area_ha),
    detail: `${formatCount(summary.observed_zones)} ${zoneNoun(layer, summary.observed_zones)} · ${layer.source_name}`,
    color: markColor(layer),
    tag: <SourceTag item={layer} />,
  }))
}

/** What a page prints for a layer in one line: hectares for mapped areas, cells for a grid. */
function figureLine({ layer, summary }: Figures): string {
  if (isGrid(layer)) return `${cellsOf(summary.observed_zones, summary.zones)} with a value`
  return `${formatCount(summary.observed_zones)} ${zoneNoun(layer, summary.observed_zones)} · ${formatHa(summary.observed_area_ha)}`
}

/** Cells per band of a cell value (for EGMS, Land Check's median per 200 m cell of the source points, not a value the source publishes): no class or threshold. */
function Histogram({ layer, m, table = true }: { layer: Layer; m: NonNullable<Figures['summary']['measurement']>; table?: boolean }) {
  return (
    <>
      <Columns
        label={`Cells per band of ${m.unit}`}
        axis={`Cells per band of ${m.unit}. Each band runs from its label up to the next one.`}
        color={markColor(layer)}
        marks={m.histogram.map((bin) => ({
          key: String(bin.lower),
          label: formatTickValue(bin.lower),
          value: bin.zones,
          valueText: `${formatCount(bin.zones)} cells`,
          detail: `${formatMeasure(bin.lower, m.unit)} to ${formatMeasure(bin.upper, m.unit)}`,
        }))}
      />
      {table && (
        <TableView
          caption={`Cells per band of ${m.unit}`}
          head={[`Band (${m.unit})`, 'Cells']}
          rows={m.histogram.map((bin) => [`${bin.lower} to ${bin.upper}`, formatCount(bin.zones)])}
        />
      )}
    </>
  )
}

function OverviewPage({ figures, layers, onPage }: { figures: Figures[]; layers: Layer[]; onPage: Props['onPage'] }) {
  const flood = byDate(ofHazard(figures, 'flood_history'))
  const hazardZones = ofHazard(figures, 'flood_hazard_zone')
  const ground = ofHazard(figures, 'ground_stability').filter((f) => f.summary.measurement)
  const series = vegetationSeries(layers)
  const sources = new Set(layers.map((layer) => layer.source_name))
  return (
    <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
      <Card title="Flood" action={<OpenPage page="flood" onPage={onPage} />}>
        {flood.length === 0 && hazardZones.length === 0 ? (
          <NotAssessed what="flood" />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {[...flood, ...hazardZones].map((f) => (
              <li key={f.layer.id} className="flex flex-col gap-1 border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
                <LayerLine layer={f.layer} />
                <span className="font-mono text-[12px] text-ink-2 tabular-nums">{figureLine(f)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Ground stability" action={<OpenPage page="ground" onPage={onPage} />}>
        {ground.length === 0 ? (
          <NotAssessed what="ground stability" />
        ) : (
          ground.map(({ layer, summary }) => {
            const m = summary.measurement!
            return (
              <div key={layer.id} className="flex flex-col gap-3">
                <LayerLine layer={layer} />
                <p className="flex flex-col">
                  <span className="text-[26px] leading-8 font-semibold">{formatMeasure(m.median, m.unit)}</span>
                  <span className={BODY}>
                    Median of {formatCount(m.zones)} cells, from {formatMeasure(m.min, m.unit)} to {formatMeasure(m.max, m.unit)}.
                    {isEgmsCellMedian(layer)
                      ? " Each cell holds Land Check's median of the EGMS Ortho points in it, with no stability class."
                      : ' No stability class is applied.'}
                  </span>
                </p>
                <Histogram layer={layer} m={m} table={false} />
              </div>
            )
          })
        )}
      </Card>

      <Card title="Summer vegetation" action={<OpenPage page="vegetation" onPage={onPage} />}>
        {series ? <MedianColumns series={series} figures={figures} compact /> : <NotAssessed what="summer vegetation" />}
      </Card>

      <Card title="Sources and method" action={<OpenPage page="sources" onPage={onPage} />}>
        <p className={BODY}>
          {formatCount(layers.length)} layers from {formatCount(sources.size)} sources. Each layer names its source, date,
          method and dataset version, and the figures on these pages are counted from the served dataset.
        </p>
      </Card>
    </div>
  )
}

function FloodPage({ figures, onPage }: { figures: Figures[]; onPage: Props['onPage'] }) {
  const flood = byDate(ofHazard(figures, 'flood_history'))
  const mapped = flood.filter((f) => !isGrid(f.layer))
  const gridded = flood.filter((f) => isGrid(f.layer))
  const hazardZones = ofHazard(figures, 'flood_hazard_zone')
  if (flood.length === 0 && hazardZones.length === 0) return <NotAssessed what="flood" />
  return (
    <>
      {mapped.length > 0 && (
        <Card title="Mapped flood extent per observation">
          <p className={BODY}>
            The area each source mapped as flooded, for each date. The maps differ in method and time, so compare them on
            the map side by side rather than adding them up.
          </p>
          <BarList marks={floodMarks(mapped)} label="Mapped flood extent per observation" />
          <p className="text-[11.5px] text-muted-foreground">{areaNote(mapped[0].summary.area_crs)}</p>
          <TableView
            caption="Mapped flood extent per observation"
            head={['Layer', 'Date', 'Mapped areas', 'Area (ha)', 'Method']}
            rows={mapped.map(({ layer, summary }) => [
              layer.title,
              layer.observation_date,
              formatCount(summary.observed_zones),
              formatHa(summary.observed_area_ha).replace(' ha', ''),
              layer.method_version,
            ])}
          />
        </Card>
      )}
      {gridded.length > 0 && (
        <Card title="Flood maps on the grid">
          <p className={BODY}>
            These maps give a value per grid cell. A cell counts when any water was mapped in it, so they are shown as
            cells, never as a flooded area in hectares.
          </p>
          <ul className="flex flex-col gap-3">
            {gridded.map(({ layer, summary }) => (
              <li key={layer.id} className="flex flex-col gap-1 border-b border-border/60 pb-3 last:border-0 last:pb-0">
                <LayerLine layer={layer} />
                <span className="font-mono text-[12px] text-ink-2 tabular-nums">
                  {cellsOf(summary.observed_zones, summary.zones)} with water mapped
                  {summary.measurement &&
                    ` · median of those cells ${formatMeasure(summary.measurement.median, summary.measurement.unit)}`}
                </span>
              </li>
            ))}
          </ul>
          <TableView
            caption="Flood maps on the grid"
            head={['Layer', 'Date', 'Cells with water', 'Cells in the layer', 'Method']}
            rows={gridded.map(({ layer, summary }) => [
              layer.title,
              layer.observation_date,
              formatCount(summary.observed_zones),
              formatCount(summary.zones),
              layer.method_version,
            ])}
          />
        </Card>
      )}
      {hazardZones.length > 0 && (
        <Card title="Official flood-hazard zones">
          <ul className="flex flex-col gap-3">
            {hazardZones.map(({ layer, summary }) => (
              <li key={layer.id} className="flex flex-col gap-1">
                <LayerLine layer={layer} />
                <span className="font-mono text-[12px] text-ink-2 tabular-nums">
                  {formatHa(summary.observed_area_ha)} in {formatCount(summary.observed_zones)}{' '}
                  {zoneNoun(layer, summary.observed_zones)}
                </span>
                <span className={BODY}>{layer.meaning}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="How to read a place" action={<OpenPage page="map" onPage={onPage} label="Open the map" />}>
        <StatusGuide layers={hazardZones.map(({ layer }) => layer)} />
      </Card>
      <Card title="About each layer">
        <AboutLayers figures={[...flood, ...hazardZones]} />
      </Card>
    </>
  )
}

function GroundPage({ figures }: { figures: Figures[] }) {
  const ground = ofHazard(figures, 'ground_stability')
  if (ground.length === 0) return <NotAssessed what="ground stability" />
  return (
    <>
      {ground.map(({ layer, summary }) => {
        const m = summary.measurement
        return (
          <Card key={layer.id} title={layer.title}>
            <div className="flex">
              <SourceTag item={layer} />
            </div>
            {m ? (
              <>
                <dl className="grid grid-cols-3 gap-3 max-[700px]:grid-cols-1">
                  <Stat label="Median" value={formatMeasure(m.median, m.unit)} />
                  <Stat label="Cells with a value" value={formatCount(m.zones)} />
                  <Stat label="Range" value={`${formatMeasure(m.min, m.unit)} to ${formatMeasure(m.max, m.unit)}`} />
                </dl>
                <p className={BODY}>
                  {isEgmsCellMedian(layer)
                    ? "Each value is Land Check's median per 200 m cell of the EGMS Ortho 100 m points, not a value EGMS publishes. "
                    : ''}
                  No stability class or threshold is applied, so the bands below are only ranges of the value.
                </p>
                <Histogram layer={layer} m={m} />
              </>
            ) : (
              <p className={BODY}>This layer has no measured values.</p>
            )}
            <AboutLayers figures={[{ layer, summary }]} />
          </Card>
        )
      })}
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-muted px-3.5 py-3">
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className="text-[18px] leading-6 font-semibold">{value}</dd>
    </div>
  )
}

const formatTickValue = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })

/** Each year of the series with its figures, oldest first. A year without figures is left out. */
function seriesRows(series: LayerSeries, figures: Figures[]) {
  const byId = new Map(figures.map((f) => [f.layer.id, f]))
  return series.layers.flatMap((layer, i) => {
    const found = byId.get(layer.id)
    return found ? [{ layer, year: series.years[i], summary: found.summary }] : []
  })
}

function MedianColumns({ series, figures, compact = false }: { series: LayerSeries; figures: Figures[]; compact?: boolean }) {
  const rows = seriesRows(series, figures).flatMap(({ layer, year, summary }) =>
    summary.measurement ? [{ layer, year, m: summary.measurement }] : [],
  )
  if (rows.length === 0) return <p className={BODY}>These layers have no measured values.</p>
  const unit = rows[0].m.unit
  return (
    <>
      <Columns
        label={`Median ${unit} per summer`}
        axis={`Median ${unit} of the cells, per summer${compact ? '' : '. The class boundaries are in each layer’s details.'}`}
        color={INK_2}
        marks={rows.map(({ layer, year, m }) => ({
          key: layer.id,
          label: year,
          value: m.median,
          valueText: formatMeasure(m.median, m.unit),
          detail: `${formatCount(m.zones)} cells`,
        }))}
      />
      {!compact && (
        <TableView
          caption={`Median ${unit} per summer`}
          head={['Summer', `Median ${unit}`, 'Cells']}
          rows={rows.map(({ year, m }) => [year, m.median, formatCount(m.zones)])}
        />
      )}
    </>
  )
}

function VegetationPage({ figures, layers }: { figures: Figures[]; layers: Layer[] }) {
  const series = vegetationSeries(layers)
  if (!series) return <NotAssessed what="summer vegetation" />
  // The classes and their colours are the legend's, as on the map.
  const classes = series.layers[0].legend.filter((entry) => !entry.coverage_status)
  const colorOf = (label: string) => classes.find((c) => c.label === label)?.color ?? INK_2
  const rows = seriesRows(series, figures)
  return (
    <>
      <Card title="Share of cells per class, each summer">
        <p className={BODY}>
          Each bar is one summer: the share of the grid's cells in each class of the layer's legend, as on the map.
        </p>
        <Legend items={classes.map((c) => ({ key: c.label, label: c.label, color: c.color }))} />
        <ul className="flex flex-col gap-2">
          {rows.map(({ layer, year, summary }) => (
            <li key={layer.id} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-3">
              <span className="font-mono text-[12px] text-ink-2">{year}</span>
              <SegmentedBar
                label={`Summer ${year}`}
                parts={summary.classes.map((c) => ({
                  key: c.label,
                  label: c.label,
                  share: c.share,
                  color: colorOf(c.label),
                  detail: `${formatCount(c.zones)} cells`,
                }))}
              />
            </li>
          ))}
        </ul>
        <TableView
          caption="Share of cells per class, each summer"
          head={['Summer', ...classes.map((c) => c.label)]}
          rows={rows.map(({ year, summary }) => [
            year,
            ...classes.map((c) => {
              const found = summary.classes.find((x) => x.label === c.label)
              return found ? formatShare(found.share) : '0%'
            }),
          ])}
        />
      </Card>
      <Card title="Median NDVI per summer">
        <MedianColumns series={series} figures={figures} />
      </Card>
      <Card title="What it shows and its limits">
        <AboutLayers figures={rows.slice(-1).map(({ layer, summary }) => ({ layer, summary }))} />
      </Card>
    </>
  )
}

const HOUSE_RULES = [
  'No data is never low risk. Observed, Not observed, No data and Not assessed are kept apart, and so are In modelled zone and Outside modelled zone, the words for a modelled zone. None of them means an area is safe.',
  'No combined hazard score. Each source is shown on its own, with its own date.',
  'Every value names its source, date, method version and dataset version.',
  'Sample data is always labelled as sample.',
  'The figures on these pages are counted from the served dataset when the server starts. None is typed in.',
]

function SourcesPage({ layers }: { layers: Layer[] }) {
  return (
    <>
      <Card title="House rules">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-5 text-ink-2">
          {HOUSE_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Card>
      <Card title="Sources, dates and methods">
        <SourcesContent layers={layers} />
      </Card>
    </>
  )
}
