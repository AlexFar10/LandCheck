import { useState } from 'react'
import { ChevronDownIcon, CircleDashedIcon, LoaderCircleIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ExternalLink } from '@/components/ExternalLink'
import { SourceTag } from '@/components/SourceTag'
import { AreaSwatch } from '@/components/Swatch'
import { cn } from '@/lib/utils'
import { MODULES, moduleTitle } from './evidence'
import { displayValue } from './format'
import { isGridLayer, legendItems, outlineDashes } from './legendStyle'
import type { Health, Layer } from './types'

interface Props {
  health: Health | null
  layers: Layer[] | null
  error: string | null
  visible: Record<string, boolean>
  failed?: Record<string, boolean>
  /** Visible layers whose map tiles are still arriving. */
  loading?: Record<string, boolean>
  onToggle: (layerId: string, show: boolean) => void
}

/** Layers grouped by module (PRD 10.5). A module without a layer says "Not assessed". */
export function LayerPanel({
  health,
  layers,
  error,
  visible,
  failed = {},
  loading = {},
  onToggle,
}: Props) {
  const isSample = health?.sample === true || layers?.some((layer) => layer.sample) === true
  const dashes = outlineDashes(layers ?? [])
  const groups = groupByModule(layers ?? [])

  return (
    <aside
      aria-label="Layers"
      className="flex h-full flex-col gap-3.5 overflow-y-auto bg-background px-4 pt-4 pb-6"
    >
      <div className="flex items-baseline justify-between gap-2">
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
      {layers?.length === 0 && <p className="text-[13px] text-muted-foreground">No layers available.</p>}

      {layers &&
        layers.length > 0 &&
        groups.map(({ title, layers: moduleLayers }) =>
          moduleLayers.length === 0 ? (
            <div
              key={title}
              className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-input px-3 py-2.5"
            >
              <h3 className="text-[11.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                {title}
              </h3>
              <Badge variant="dashed">
                <CircleDashedIcon aria-hidden="true" />
                Not assessed
              </Badge>
            </div>
          ) : (
            <div key={title} className="flex flex-col gap-2">
              <h3 className="text-[11.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                {title}
              </h3>
              <ul className="flex flex-col gap-2">
                {moduleLayers.map((layer) => (
                  <LayerCard
                    key={layer.id}
                    layer={layer}
                    dash={dashes[layer.id]}
                    checked={visible[layer.id] ?? false}
                    failed={failed[layer.id] ?? false}
                    loading={loading[layer.id] ?? false}
                    onToggle={onToggle}
                  />
                ))}
              </ul>
            </div>
          ),
        )}
    </aside>
  )
}

function LayerCard({
  layer,
  dash,
  checked,
  failed,
  loading,
  onToggle,
}: {
  layer: Layer
  dash: number[] | null
  checked: boolean
  failed: boolean
  /** The layer's tiles for the area on screen are still arriving. */
  loading: boolean
  onToggle: (layerId: string, show: boolean) => void
}) {
  const checkboxId = `layer-${layer.id}`
  const [showMeaning, setShowMeaning] = useState(layer.default_visible)
  const swatch = legendItems(layer)[0]
  return (
    <li
      className={cn(
        'flex flex-col gap-2.5 rounded-lg border bg-background p-3',
        checked ? 'border-muted-foreground/60' : 'border-border',
      )}
    >
      <div className="flex items-start gap-2.5">
        <Checkbox
          id={checkboxId}
          className="mt-px"
          checked={checked}
          onCheckedChange={(value) => onToggle(layer.id, value === true)}
        />
        <label
          htmlFor={checkboxId}
          className="min-w-0 flex-1 cursor-pointer text-[13.5px] leading-5 font-medium"
        >
          {layer.title}
        </label>
        {swatch && (
          <span
            title={isGridLayer(layer) ? 'Fill on the map' : 'Outline on the map'}
            className="mt-0.5"
          >
            <AreaSwatch color={swatch.color} dash={dash} grid={isGridLayer(layer)} />
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 pl-7">
        <SourceTag item={layer} />
      </div>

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

      <dl className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-2 gap-y-0.5 pl-7 text-[12.5px] leading-[18px]">
        <dt className="text-xs text-muted-foreground">Date</dt>
        <dd className="font-mono text-xs">{layer.observation_date}</dd>
        <dt className="text-xs text-muted-foreground">Sensor</dt>
        <dd className="min-w-0 break-words">{displayValue(layer.sensor)}</dd>
        <dt className="text-xs text-muted-foreground">Source</dt>
        <dd className="min-w-0 break-words">
          <ExternalLink href={layer.source_url}>{layer.source_name}</ExternalLink>
        </dd>
        <dt className="text-xs text-muted-foreground">Features</dt>
        <dd className="font-mono text-xs">{layer.feature_count}</dd>
        <dt className="text-xs text-muted-foreground">Method</dt>
        <dd className="min-w-0 font-mono text-xs break-words">
          {layer.method_version} · dataset {layer.dataset_version}
        </dd>
      </dl>

      {/* Kept in the page while closed, so its text can still be found. Open for default layers. */}
      <Collapsible open={showMeaning} onOpenChange={setShowMeaning} className="group/meaning pl-7">
        <CollapsibleTrigger className="-ml-0.5 inline-flex h-[26px] items-center gap-1 rounded px-0.5 text-[12.5px] font-medium hover:bg-muted">
          <ChevronDownIcon
            aria-hidden="true"
            className="size-3.5 -rotate-90 transition-transform group-data-[state=open]/meaning:rotate-0"
          />
          Meaning and limitations
        </CollapsibleTrigger>
        <CollapsibleContent forceMount hidden={!showMeaning} className="flex flex-col gap-2 pt-1">
          <p className="text-[12.5px] leading-[18px]">{layer.meaning}</p>
          <ul className="list-disc pl-4 text-[12.5px] leading-[18px] text-ink-2">
            {layer.limitations.map((limitation) => (
              <li key={limitation} className="mb-1">
                {limitation}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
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
