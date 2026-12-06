import { ChevronDownIcon } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { SourceTag } from '@/components/SourceTag'
import { AreaSwatch, BoundarySwatch } from '@/components/Swatch'
import { COVERAGE_LEGEND } from './copy'
import { drawsRaster, isGridLayer, legendItems, outlineDashes, rasterNote } from './legendStyle'
import type { Layer } from './types'

interface Props {
  layers: Layer[]
  visible: Record<string, boolean>
  /** Layers the map has drawn at least one unclassified zone of (isUnclassified). */
  unclassified?: Record<string, boolean>
}

/** Names every colour and line on the map, for the layers that are switched on (FR-04).
 * Each entry has a text label, and each polygon layer its own outline, so nothing relies on colour
 * alone. Grid layers are drawn as fills without outlines, which also sets them apart. */
export function Legend({ layers, visible, unclassified = {} }: Props) {
  if (layers.length === 0) return null
  const dashes = outlineDashes(layers)
  const shown = layers.filter((layer) => visible[layer.id])
  return (
    <Collapsible
      defaultOpen
      role="group"
      aria-label="Legend"
      className="legend group/legend max-h-[calc(100%-24px)] w-[284px] max-w-[calc(100vw-120px)] overflow-y-auto rounded-lg border bg-background shadow-md"
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-[13px] font-semibold">
        Legend
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 text-muted-foreground transition-transform group-data-[state=closed]/legend:-rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t px-3 pt-2 pb-3 text-[12.5px] leading-[18px]">
        {shown.length === 0 ? (
          <p className="text-muted-foreground">Switch on a layer to see its legend.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {shown.map((layer) => (
              <li key={layer.id} className="flex flex-col gap-1">
                <span className="font-medium">{layer.title}</span>
                <span className="flex">
                  <SourceTag item={layer} />
                </span>
                <ul className="flex flex-col gap-1">
                  {/* A raster draws only its classes, so its cells' grey never shows. */}
                  {legendItems(layer, unclassified[layer.id] && !drawsRaster(layer)).map((item) => (
                    <li key={item.label} className="flex items-center gap-2">
                      <AreaSwatch
                        color={item.color}
                        dash={dashes[layer.id]}
                        faint={item.coverage_status === 'not_observed'}
                        grid={isGridLayer(layer)}
                      />
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
                {rasterNote(layer) && (
                  <span className="text-muted-foreground">{rasterNote(layer)}</span>
                )}
              </li>
            ))}
            <li className="flex items-center gap-2 border-t pt-2.5">
              <BoundarySwatch />
              <span>{COVERAGE_LEGEND}</span>
            </li>
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
