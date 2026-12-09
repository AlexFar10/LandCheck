import { AreaSwatch, BoundarySwatch } from '@/components/Swatch'
import { COVERAGE_LEGEND } from './copy'
import { drawsRaster, isGridLayer, isHatched, legendItems, rasterNote } from './legendStyle'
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
