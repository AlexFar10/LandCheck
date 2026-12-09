import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDownIcon,
  CircleDashedIcon,
  Columns2Icon,
  LoaderCircleIcon,
  PanelLeftCloseIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ExternalLink } from '@/components/ExternalLink'
import { SourceTag } from '@/components/SourceTag'
import { cn } from '@/lib/utils'
import { groupByModule } from './evidence'
import { groupSeries, seriesId, shownIndex, type LayerItem, type LayerSeries } from './series'
import { displayValue } from './format'
import { CoverageLegend, LayerLegend } from './Legend'
import { outlineDashes, sourceKind, type SourceKind } from './legendStyle'
import type { Health, Layer } from './types'

interface Props {
  health: Health | null
  layers: Layer[] | null
  error: string | null
  visible: Record<string, boolean>
  failed?: Record<string, boolean>
  /** Visible layers whose map tiles are still arriving. */
  loading?: Record<string, boolean>
  /** Layers the map has drawn at least one unclassified zone of, so the legend names that grey. */
  unclassified?: Record<string, boolean>
  onToggle: (layerId: string, show: boolean) => void
  /** The layer last switched on from the evidence panel: its card scrolls into view and flashes. */
  highlight?: { id: string; n: number } | null
  /** Opens or closes the side-by-side comparison. Absent when no two layers can be compared. */
  onCompare?: () => void
  /** Whether the map shows two layers side by side. */
  comparing?: boolean
  /** The year picked for each series while it is off, so the evidence panel shows the same year.
   * Without these props the panel keeps the picked years itself. */
  picked?: Record<string, string>
  onPick?: (seriesId: string, layerId: string) => void
  /** Folds the layers card on the map (#145). Absent where the panel cannot fold. */
  onFold?: () => void
}

const MODULE_HEADING = 'text-[11px] font-semibold tracking-wider text-muted-foreground uppercase'

/** The Source filter from Stefana's mockup B (#145), in the order of the source tags. */
const SOURCE_ORDER: SourceKind[] = ['cems', 'anar', 'analysis', 'sample']
const SOURCE_FILTER_LABEL: Record<SourceKind, string> = {
  cems: 'CEMS reference',
  anar: 'ANAR reference',
  analysis: 'Land Check analysis',
  sample: 'Sample',
}
type SourceFilter = SourceKind | 'all'

const isItemOn = (item: LayerItem, visible: Record<string, boolean>) =>
  item.kind === 'layer' ? Boolean(visible[item.layer.id]) : item.layers.some((l) => visible[l.id])

const itemMatches = (item: LayerItem, source: SourceFilter) =>
  source === 'all' ||
  (item.kind === 'layer'
    ? sourceKind(item.layer) === source
    : item.layers.some((layer) => sourceKind(layer) === source))

/** Layers grouped by module (PRD 10.5). A module without a layer says "Not assessed". Each card
 * shows the layer's title and tag, its legend while it is on, and its details on request. */
export function LayerPanel({
  health,
  layers,
  error,
  visible,
  failed = {},
  loading = {},
  unclassified = {},
  onToggle,
  highlight = null,
  onCompare,
  comparing = false,
  picked,
  onPick,
  onFold,
}: Props) {
  const [ownPicked, setOwnPicked] = useState<Record<string, string>>({})
  const [source, setSource] = useState<SourceFilter>('all')
  const sourceLabel = useId()
  const pickedYears = picked ?? ownPicked
  const pickYear =
    onPick ?? ((id: string, layerId: string) => setOwnPicked((prev) => ({ ...prev, [id]: layerId })))
  const isSample = health?.sample === true || layers?.some((layer) => layer.sample) === true
  const dashes = outlineDashes(layers ?? [])
  const groups = groupByModule(layers ?? [])
  const anyVisible = (layers ?? []).some((layer) => visible[layer.id])
  const kinds = SOURCE_ORDER.filter((kind) => (layers ?? []).some((layer) => sourceKind(layer) === kind))

  return (
    <aside
      aria-label="Layers"
      className="flex h-full flex-col gap-3 overflow-y-auto bg-subtle px-3 pt-4 pb-6"
    >
      <div data-tour="compare" className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-[15px] leading-5 font-semibold">
          Layers
          {layers && layers.length > 0 && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">{layers.length}</span>
          )}
        </h2>
        <div className="flex items-center gap-1">
          {onCompare && (
            <Button
              type="button"
              size="sm"
              variant={comparing ? 'default' : 'outline'}
              aria-pressed={comparing}
              onClick={onCompare}
            >
              <Columns2Icon aria-hidden="true" />
              Compare
            </Button>
          )}
          {onFold && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Hide layers"
              className="max-[900px]:hidden"
              onClick={onFold}
            >
              <PanelLeftCloseIcon aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      {comparing && (
        <p className="px-1 text-[12.5px] leading-[18px] text-ink-2">
          The map shows two layers side by side. Pick them at the top of the map. The switches
          below apply again when you close the comparison.
        </p>
      )}

      {isSample && (
        <Alert variant="sample" role="status" className="text-[13px]">
          SAMPLE DATA: the API is serving an invented fixture. Nothing shown is a real result.
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" role="alert" className="flex-row items-start gap-2 text-[13px]">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </Alert>
      )}

      {/* Hides only layers that are off: a layer on the map keeps its row and legend (FR-04). */}
      {kinds.length > 1 && (
        <div className="flex flex-col gap-1.5 px-1">
          <span id={sourceLabel} className={MODULE_HEADING}>
            Source
          </span>
          <ToggleGroup
            type="single"
            value={source}
            onValueChange={(value) => {
              if (value) setSource(value as SourceFilter)
            }}
            aria-labelledby={sourceLabel}
            className="flex-wrap gap-1"
          >
            <ToggleGroupItem value="all">All</ToggleGroupItem>
            {kinds.map((kind) => (
              <ToggleGroupItem key={kind} value={kind}>
                {SOURCE_FILTER_LABEL[kind]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}

      {layers === null && !error && (
        <p className="text-[13px] text-muted-foreground">Loading layers…</p>
      )}
      {layers?.length === 0 && (
        <p className="text-[13px] text-muted-foreground">No layers available.</p>
      )}

      {layers &&
        layers.length > 0 &&
        groups.map(({ title, layers: moduleLayers }) =>
          moduleLayers.length === 0 ? (
            <div key={title} className="flex items-center justify-between gap-2 px-1 py-1">
              <h3 className={MODULE_HEADING}>{title}</h3>
              <Badge variant="dashed">
                <CircleDashedIcon aria-hidden="true" />
                Not assessed
              </Badge>
            </div>
          ) : (
            <ModuleSection
              key={title}
              title={title}
              items={groupSeries(moduleLayers)}
              visible={visible}
              source={source}
              renderItem={(item) =>
                item.kind === 'layer' ? (
                  <LayerCard
                    key={item.layer.id}
                    layer={item.layer}
                    dash={dashes[item.layer.id]}
                    checked={visible[item.layer.id] ?? false}
                    failed={failed[item.layer.id] ?? false}
                    loading={loading[item.layer.id] ?? false}
                    unclassified={unclassified[item.layer.id] ?? false}
                    onToggle={(show) => onToggle(item.layer.id, show)}
                    flash={highlight?.id === item.layer.id ? highlight.n : 0}
                  />
                ) : (
                  <SeriesCard
                    key={item.title}
                    series={item}
                    picked={pickedYears}
                    onPick={pickYear}
                    dashes={dashes}
                    visible={visible}
                    failed={failed}
                    loading={loading}
                    unclassified={unclassified}
                    onToggle={onToggle}
                    flash={
                      highlight && item.layers.some((l) => l.id === highlight.id) ? highlight.n : 0
                    }
                  />
                )
              }
            />
          ),
        )}

      {anyVisible && (
        <div className="mx-1 border-t pt-3">
          <CoverageLegend />
        </div>
      )}
    </aside>
  )
}

/** A module's layers under a small label that folds them away, like a sidebar menu section.
 * Folding hides only the layers that are off: a layer on the map keeps its row and legend, so
 * the map's colours stay explained (FR-04). */
function ModuleSection({
  title,
  items,
  visible,
  source = 'all',
  renderItem,
}: {
  title: string
  items: LayerItem[]
  visible: Record<string, boolean>
  /** The Source filter. Like folding, it hides only layers that are off. */
  source?: SourceFilter
  renderItem: (item: LayerItem) => ReactNode
}) {
  const [open, setOpen] = useState(true)
  const isOn = (item: LayerItem) => isItemOn(item, visible)
  const on = items.filter(isOn).length
  const shown = (open ? items : items.filter(isOn)).filter(
    (item) => isOn(item) || itemMatches(item, source),
  )
  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section aria-label={title} className="group/module flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className={MODULE_HEADING}>
            <CollapsibleTrigger className="inline-flex items-center gap-1 rounded uppercase hover:text-foreground">
              {title}
              <ChevronDownIcon
                aria-hidden="true"
                className="size-3.5 transition-transform duration-200 group-data-[state=closed]/module:-rotate-90 motion-reduce:transition-none"
              />
            </CollapsibleTrigger>
          </h3>
          <span className="text-[11px] text-muted-foreground">
            {on > 0 ? `${on} of ${items.length} on` : items.length}
          </span>
        </div>
        {/* Never hidden as a whole: when folded it still lists the layers that are on. */}
        <CollapsibleContent forceMount hidden={false} asChild>
          <ul className="reveal flex flex-col gap-1">{shown.map(renderItem)}</ul>
        </CollapsibleContent>
        {open && shown.length === 0 && (
          <p className="px-1 text-[12px] text-muted-foreground">No layer from this source.</p>
        )}
      </section>
    </Collapsible>
  )
}

/** One product in several years: one card, one checkbox and a year picker. Only one year is on
 * the map at a time, because the years share their colours and would hide each other. */
function SeriesCard({
  series,
  picked,
  onPick,
  dashes,
  visible,
  failed,
  loading,
  unclassified,
  onToggle,
  flash = 0,
}: {
  series: LayerSeries
  picked: Record<string, string>
  onPick: (seriesId: string, layerId: string) => void
  dashes: Record<string, number[] | null>
  visible: Record<string, boolean>
  failed: Record<string, boolean>
  loading: Record<string, boolean>
  unclassified: Record<string, boolean>
  onToggle: (layerId: string, show: boolean) => void
  flash?: number
}) {
  const anyOn = series.layers.some((layer) => visible[layer.id])
  // While the series is off, the picked year. While it is on, the year on the map wins.
  const index = shownIndex(series, visible, picked)
  const layer = series.layers[index]
  const pick = (i: number) => {
    onPick(seriesId(series), series.layers[i].id)
    if (!anyOn) return
    onToggle(series.layers[i].id, true)
    series.layers.forEach((other, j) => {
      if (j !== i && visible[other.id]) onToggle(other.id, false)
    })
  }
  const toggle = (show: boolean) => {
    if (show) onToggle(layer.id, true)
    else series.layers.forEach((member) => visible[member.id] && onToggle(member.id, false))
  }
  return (
    <LayerCard
      layer={layer}
      title={series.title}
      dash={dashes[layer.id]}
      checked={anyOn}
      failed={failed[layer.id] ?? false}
      loading={loading[layer.id] ?? false}
      unclassified={unclassified[layer.id] ?? false}
      onToggle={toggle}
      flash={flash}
      picker={
        <ToggleGroup
          type="single"
          aria-label={`Year: ${series.title}`}
          value={String(index)}
          // A click on the picked year would clear it; a series always shows one year.
          onValueChange={(value) => value && pick(Number(value))}
          className="grid w-full grid-cols-4 gap-1"
        >
          {series.years.map((year, i) => (
            <ToggleGroupItem
              key={year}
              value={String(i)}
              aria-label={year}
              className={cn(
                'px-0 font-mono text-[11.5px]',
                // While the series is off, the picked year is outlined, not filled.
                !anyOn &&
                  'data-[state=on]:border-foreground data-[state=on]:bg-background data-[state=on]:text-foreground',
              )}
            >
              {year}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    />
  )
}

function LayerCard({
  layer,
  title = layer.title,
  dash,
  checked,
  failed,
  loading,
  unclassified,
  onToggle,
  picker,
  flash = 0,
}: {
  layer: Layer
  /** The card's title: a series shows its title without the year. */
  title?: string
  /** A series' year picker, under the title. */
  picker?: ReactNode
  /** Changes when the card should scroll into view and flash. 0: never. */
  flash?: number
  dash: number[] | null
  checked: boolean
  failed: boolean
  /** The layer's tiles for the area on screen are still arriving. */
  loading: boolean
  unclassified: boolean
  onToggle: (show: boolean) => void
}) {
  const checkboxId = picker ? `series-${layer.id}` : `layer-${layer.id}`
  const [open, setOpen] = useState(false)
  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    const el = card.current
    if (!flash || !el) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    el.scrollIntoView?.({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
    // Restart the flash, even when the same card flashed a moment ago.
    el.classList.remove('flash')
    void el.offsetWidth
    el.classList.add('flash')
  }, [flash])
  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <li
        ref={card}
        className={cn(
          'group/card flex flex-col gap-2 rounded-lg px-2 py-2 transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none',
          checked
            ? 'bg-background shadow-sm ring-1 ring-border'
            : 'hover:bg-muted',
        )}
      >
        <div className="flex items-start gap-2.5">
          <Checkbox
            id={checkboxId}
            className="mt-px"
            checked={checked}
            onCheckedChange={(value) => onToggle(value === true)}
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <label
              htmlFor={checkboxId}
              className="cursor-pointer text-[13px] leading-[18px] font-medium"
            >
              {title}
            </label>
            <SourceTag item={layer} />
            {picker}
          </div>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Details: ${title}`}
              className="-my-1 -mr-1 size-7 text-muted-foreground"
            >
              <ChevronDownIcon
                aria-hidden="true"
                className="transition-transform duration-200 group-data-[state=open]/card:rotate-180 motion-reduce:transition-none"
              />
            </Button>
          </CollapsibleTrigger>
        </div>

        {checked && !failed && (
          <div className="reveal pl-7">
            <LayerLegend layer={layer} dash={dash} unclassified={unclassified} />
          </div>
        )}

        {checked && loading && !failed && (
          <p
            role="status"
            className="layer-loading flex items-center gap-1.5 pl-7 text-[12.5px] text-muted-foreground"
          >
            <LoaderCircleIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
            />
            Loading map data…
          </p>
        )}

        {failed && (
          <div className="pl-7">
            <p
              role="alert"
              className="flex items-center gap-1.5 rounded-md border border-danger-border bg-danger-soft px-2 py-1.5 text-[12.5px] text-danger"
            >
              <TriangleAlertIcon aria-hidden="true" className="size-3.5 shrink-0" />
              This layer could not be loaded.
            </p>
          </div>
        )}

        {/* Kept mounted while closed, so opening it again is instant. */}
        <CollapsibleContent
          forceMount
          hidden={!open}
          className="reveal flex flex-col gap-2.5 border-t border-border-soft pt-2.5 pl-7 text-[12.5px] leading-[18px]"
        >
          <dl className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-2 gap-y-1">
            <dt className="text-muted-foreground">Date</dt>
            <dd className="font-mono text-xs">{layer.observation_date}</dd>
            <dt className="text-muted-foreground">Sensor</dt>
            <dd className="min-w-0 break-words">{displayValue(layer.sensor)}</dd>
            <dt className="text-muted-foreground">Source</dt>
            <dd className="min-w-0 break-words">
              <ExternalLink href={layer.source_url}>{layer.source_name}</ExternalLink>
            </dd>
          </dl>
          <p>{layer.meaning}</p>
          {layer.limitations.length > 0 && (
            <ul className="list-disc pl-4 text-ink-2">
              {layer.limitations.map((limitation) => (
                <li key={limitation} className="mb-1">
                  {limitation}
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground">
            Method{' '}
            <span className="font-mono text-[11.5px]">
              {layer.method_version} · dataset {layer.dataset_version}
            </span>
          </p>
        </CollapsibleContent>
      </li>
    </Collapsible>
  )
}
