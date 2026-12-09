import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowLeftRightIcon, MinusIcon, PlusIcon, XIcon } from 'lucide-react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { Button } from '@/components/ui/button'
import { SourceTag } from '@/components/SourceTag'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { clampDivider, type ComparePair } from './compare'
import { groupByModule } from './evidence'
import { LayerLegend } from './Legend'
import { outlineDashes } from './legendStyle'
import type { Camera } from './camera'
import { syncMaps } from './syncMaps'
import { MapView } from './MapView'
import type { Layer, Place } from './types'

interface Props {
  layers: Layer[]
  pair: ComparePair
  onPair: (pair: ComparePair) => void
  onClose: () => void
  selectedId: string | null
  point: Place | null
  flyTo: Place | null
  startCamera: () => Camera | null
  onCamera: (camera: Camera) => void
  onSelect: (zoneId: string, layerId: string, place: Place) => void
  onSelectPoint: (lng: number, lat: number) => void
  onLayerError: (layerId: string, status?: number) => void
  onLayerLoading: (layerId: string, loading: boolean) => void
  loadingTitles: string[]
}

/** The two compared maps, kept on one view by `syncMaps`. */
function useSyncedMaps() {
  const [left, setLeft] = useState<MapLibreMap | null>(null)
  const [right, setRight] = useState<MapLibreMap | null>(null)
  useEffect(() => {
    if (!left || !right) return
    return syncMaps(left, right)
  }, [left, right])
  return { left, setLeft, setRight }
}

function LayerPicker({
  label,
  layers,
  value,
  other,
  onChange,
}: {
  label: string
  layers: Layer[]
  value: string
  other: string
  onChange: (id: string) => void
}) {
  const layer = layers.find((l) => l.id === value)
  const dash = layer ? (outlineDashes(layers)[layer.id] ?? null) : null
  return (
    <div className="pointer-events-auto flex min-w-0 flex-col gap-1 rounded-lg border bg-background/95 px-2.5 py-2 shadow-md">
      <label className="flex min-w-0 flex-col gap-0.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
        <select
          className="h-8 max-w-full min-w-0 rounded-md border border-input bg-background px-2 text-[13px] font-medium tracking-normal text-foreground normal-case shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {groupByModule(layers)
            .filter((group) => group.layers.length > 0)
            .map((group) => (
              <optgroup key={group.title} label={group.title}>
                {group.layers.map((l) => (
                  // The other side's layer cannot be picked: a comparison needs two layers.
                  <option key={l.id} value={l.id} disabled={l.id === other}>
                    {l.title}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      </label>
      {layer && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-2">
          <SourceTag item={layer} />
          {/* On a phone the credits line below names the source, and the map needs the room. */}
          <span className="max-[600px]:hidden">{layer.source_name}</span>
        </div>
      )}
      {/* Each compared layer keeps its legend, whatever is ticked in the sidebar (FR-04). */}
      {layer && (
        <div className="max-h-28 overflow-y-auto pt-0.5">
          <LayerLegend layer={layer} dash={dash} />
        </div>
      )}
    </div>
  )
}

/**
 * Two layers on one view, split by a divider that can be dragged or moved with the arrow keys.
 * The layers are only shown next to each other: nothing is merged, scored or subtracted.
 * Each side is its own map, so a click on either side opens the evidence for that place.
 */
export function CompareMap({
  layers,
  pair,
  onPair,
  onClose,
  selectedId,
  point,
  flyTo,
  startCamera,
  onCamera,
  onSelect,
  onSelectPoint,
  onLayerError,
  onLayerLoading,
  loadingTitles,
}: Props) {
  const [position, setPosition] = useState(50)
  const box = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const { left: leftMap, setLeft, setRight } = useSyncedMaps()
  const left = layers.find((layer) => layer.id === pair.left)
  const right = layers.find((layer) => layer.id === pair.right)
  if (!left || !right) return null

  const moveTo = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    setPosition(clampDivider(((clientX - rect.left) / rect.width) * 100))
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
    moveTo(event.clientX)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) moveTo(event.clientX)
  }
  const onPointerUp = () => {
    dragging.current = false
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 20 : 5
    const next =
      event.key === 'ArrowLeft'
        ? position - step
        : event.key === 'ArrowRight'
          ? position + step
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? 100
              : null
    if (next === null) return
    event.preventDefault()
    setPosition(clampDivider(next))
  }

  const shared = {
    selectedId,
    point,
    onSelect,
    onSelectPoint,
    onLayerError,
    onLayerLoading,
    onCamera,
    startCamera,
  }

  return (
    <div ref={box} className="compare relative h-full w-full" data-testid="compare">
      <div className="absolute inset-0">
        {/* Neither map shows its own credits or buttons: the divider would cut them. They are
            drawn once below, over both maps. */}
        <MapView
          key={`left-${left.id}`}
          {...shared}
          layers={[left]}
          visible={{ [left.id]: true }}
          flyTo={flyTo}
          onReady={setLeft}
          attribution={false}
          controls={false}
        />
      </div>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${position}%)` }}>
        <MapView
          key={`right-${right.id}`}
          {...shared}
          layers={[right]}
          visible={{ [right.id]: true }}
          onReady={setRight}
          attribution={false}
          controls={false}
          loadingTitles={loadingTitles}
        />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Divider between the two layers"
        aria-valuemin={5}
        aria-valuemax={95}
        aria-valuenow={position}
        aria-valuetext={`${position}% shows ${left.title}`}
        tabIndex={0}
        className="compare-divider group absolute top-0 bottom-0 z-10 w-8 -translate-x-1/2 cursor-ew-resize touch-none outline-none"
        style={{ left: `${position}%` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-background shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" />
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 flex size-8 -translate-1/2 items-center justify-center rounded-full border bg-background shadow-md transition-transform group-hover:scale-110 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-active:scale-95"
        >
          <ArrowLeftRightIcon className="size-4" />
        </span>
      </div>

      <div className="absolute top-3 right-3 z-20 flex flex-col overflow-hidden rounded-md border bg-background shadow-md">
        <Button type="button" variant="ghost" size="icon" className="rounded-none" aria-label="Zoom in" onClick={() => leftMap?.zoomIn()}>
          <PlusIcon aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="rounded-none border-t" aria-label="Zoom out" onClick={() => leftMap?.zoomOut()}>
          <MinusIcon aria-hidden="true" />
        </Button>
      </div>

      {/* The credits of the basemap and of both layers (FR-20), whatever the divider covers. */}
      <p className="compare-credits absolute right-0 bottom-0 z-20 max-w-full bg-background/80 px-1.5 py-0.5 text-right text-[12px] leading-[18px] text-foreground/75">
        ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
          OpenStreetMap
        </a>{' '}
        contributors | Left: {left.attribution} | Right: {right.attribution}
      </p>

      {/* Below the address search, which floats at the top of the map (#145). On a phone the
          search hides during a comparison, so the pickers take the top. */}
      <div className="pointer-events-none absolute top-[68px] right-14 left-3 z-20 max-[900px]:top-3 flex items-start justify-between gap-2 max-[600px]:right-12 max-[600px]:flex-col">
        <div className="flex min-w-0 max-w-[45%] items-start gap-1.5 max-[600px]:max-w-full">
          <LayerPicker label="Left" layers={layers} value={left.id} other={right.id} onChange={(id) => onPair({ left: id, right: right.id })} />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="pointer-events-auto shadow-md"
                aria-label="Close comparison"
                onClick={onClose}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Close comparison</TooltipContent>
          </Tooltip>
        </div>
        <div className="min-w-0 max-w-[45%] max-[600px]:max-w-full">
          <LayerPicker label="Right" layers={layers} value={right.id} other={left.id} onChange={(id) => onPair({ left: left.id, right: id })} />
        </div>
      </div>
    </div>
  )
}
