import { AreaSwatch, BoundarySwatch } from '@/components/Swatch'
import { cn } from '@/lib/utils'
import { COVERAGE_LEGEND } from './copy'
import { groupByModule } from './evidence'
import {
  drawsRaster,
  isGridLayer,
  isHatched,
  legendItems,
  outlineDashes,
  rasterNote,
} from './legendStyle'
import type { Layer } from './types'

/** Names every colour one layer draws on the map (FR-04). Shown in the layer's card while the
 * layer is switched on. Each entry has a text label, and each polygon layer its own outline, so
 * nothing relies on colour alone. Grid layers are drawn as fills without outlines, which also
 * sets them apart. */
export function LayerLegend({
  layer,
  dash,
  unclassified = false,
}: {
  layer: Layer
  dash: number[] | null
  /** The map has drawn at least one unclassified zone of this layer (isUnclassified). */
  unclassified?: boolean
}) {
  const note = rasterNote(layer)
  return (
    <div className="flex flex-col gap-1 text-[12.5px] leading-[18px]">
      <ul aria-label={`Legend: ${layer.title}`} className="legend flex flex-col gap-1">
        {/* A raster draws only its classes, so its cells' grey never shows. */}
        {legendItems(layer, unclassified && !drawsRaster(layer)).map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <AreaSwatch
              color={item.color}
              dash={dash}
              faint={item.coverage_status === 'not_observed'}
              grid={isGridLayer(layer)}
              hatch={isHatched(layer)}
            />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
      {note && <p className="text-muted-foreground">{note}</p>}
    </div>
  )
}

/** The dash-dot line every layer draws around its coverage. */
export function CoverageLegend() {
  return (
    <p className="flex items-center gap-2 text-[12.5px] leading-[18px] text-ink-2">
      <BoundarySwatch />
      <span>{COVERAGE_LEGEND}</span>
    </p>
  )
}

/** While the layers card is folded, the switched-on layers' legends stay on the map (FR-04,
 * #147 review): each layer's title and legend, in the card's order, then the coverage line once.
 * Nothing shows while no layer is on. A layer that failed draws nothing, so it says so instead. */
export function MapLegend({
  layers,
  visible,
  failed = {},
  unclassified = {},
  className,
}: {
  layers: Layer[]
  visible: Record<string, boolean>
  failed?: Record<string, boolean>
  unclassified?: Record<string, boolean>
  className?: string
}) {
  const on = groupByModule(layers)
    .flatMap((group) => group.layers)
    .filter((layer) => visible[layer.id])
  if (on.length === 0) return null
  const dashes = outlineDashes(layers)
  return (
    <section
      aria-label="Map legend"
      className={cn(
        'flex min-h-0 w-fit max-w-[340px] flex-col gap-2 overflow-y-auto rounded-lg border bg-background/95 px-3 py-2 shadow-md',
        className,
      )}
    >
      {on.map((layer) => (
        <div key={layer.id} className="flex flex-col gap-1">
          <p className="text-[12px] leading-4 font-medium">{layer.title}</p>
          {failed[layer.id] ? (
            <p className="text-[12px] text-danger">This layer could not be loaded.</p>
          ) : (
            <LayerLegend
              layer={layer}
              dash={dashes[layer.id] ?? null}
              unclassified={unclassified[layer.id] ?? false}
            />
          )}
        </div>
      ))}
      <div className="border-t pt-2">
        <CoverageLegend />
      </div>
    </section>
  )
}
