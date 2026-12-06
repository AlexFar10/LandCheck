import { useState, type ReactNode } from 'react'
import { ChevronDownIcon, CircleDashedIcon, LoaderCircleIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ExternalLink } from '@/components/ExternalLink'
import { SourceTag } from '@/components/SourceTag'
import { cn } from '@/lib/utils'
import { MODULES, moduleTitle } from './evidence'
import { displayValue } from './format'
import { CoverageLegend, LayerLegend } from './Legend'
import { outlineDashes } from './legendStyle'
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
}

const MODULE_HEADING = 'text-[11px] font-semibold tracking-wider text-muted-foreground uppercase'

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
}: Props) {
  const isSample = health?.sample === true || layers?.some((layer) => layer.sample) === true
  const dashes = outlineDashes(layers ?? [])
  const groups = groupByModule(layers ?? [])
  const anyVisible = (layers ?? []).some((layer) => visible[layer.id])

  return (
    <aside
      aria-label="Layers"
      className="flex h-full flex-col gap-3 overflow-y-auto bg-subtle px-3 pt-4 pb-6"
    >
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-[15px] leading-5 font-semibold">Layers</h2>
        {layers && layers.length > 0 && (
          <span className="text-xs text-muted-foreground">{layers.length}</span>
        )}
      </div>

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
              layers={moduleLayers}
              visible={visible}
              renderLayer={(layer) => (
                <LayerCard
                  key={layer.id}
                  layer={layer}
                  dash={dashes[layer.id]}
                  checked={visible[layer.id] ?? false}
                  failed={failed[layer.id] ?? false}
                  loading={loading[layer.id] ?? false}
                  unclassified={unclassified[layer.id] ?? false}
                  onToggle={onToggle}
                />
              )}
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
  layers,
  visible,
  renderLayer,
}: {
  title: string
  layers: Layer[]
  visible: Record<string, boolean>
  renderLayer: (layer: Layer) => ReactNode
}) {
  const [open, setOpen] = useState(true)
  const on = layers.filter((layer) => visible[layer.id]).length
  const shown = open ? layers : layers.filter((layer) => visible[layer.id])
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
            {on > 0 ? `${on} of ${layers.length} on` : layers.length}
          </span>
        </div>
        {/* Never hidden as a whole: when folded it still lists the layers that are on. */}
        <CollapsibleContent forceMount hidden={false} asChild>
          <ul className="reveal flex flex-col gap-1">{shown.map(renderLayer)}</ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  )
}

function LayerCard({
  layer,
  dash,
  checked,
  failed,
  loading,
  unclassified,
  onToggle,
}: {
  layer: Layer
  dash: number[] | null
  checked: boolean
  failed: boolean
  /** The layer's tiles for the area on screen are still arriving. */
  loading: boolean
  unclassified: boolean
  onToggle: (layerId: string, show: boolean) => void
}) {
  const checkboxId = `layer-${layer.id}`
  const [open, setOpen] = useState(false)
  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <li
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
            onCheckedChange={(value) => onToggle(layer.id, value === true)}
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <label
              htmlFor={checkboxId}
              className="cursor-pointer text-[13px] leading-[18px] font-medium"
            >
              {layer.title}
            </label>
            <SourceTag item={layer} />
          </div>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Details: ${layer.title}`}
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

/** The three modules in a fixed order, then any other hazard type the API serves. */
function groupByModule(layers: Layer[]): { title: string; layers: Layer[] }[] {
  const titles = MODULES.map((module) => module.title)
  for (const layer of layers) {
    const title = moduleTitle(layer.hazard_type)
    if (!titles.includes(title)) titles.push(title)
  }
  return titles.map((title) => ({
    title,
    layers: layers.filter((layer) => moduleTitle(layer.hazard_type) === title),
  }))
}
