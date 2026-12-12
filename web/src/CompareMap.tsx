import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowLeftRightIcon, ChevronDownIcon, InfoIcon, MinusIcon, PlusIcon, XIcon } from 'lucide-react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { SourceTag } from '@/components/SourceTag'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { clampDivider, DETAILS_GAP, gripRoom, type ComparePair } from './compare'
import { OSM_COPYRIGHT_URL } from './credits'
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
  open,
  onOpen,
  detailsMax,
}: {
  label: string
  layers: Layer[]
  value: string
  other: string
  onChange: (id: string) => void
  /** Below 900 px the card is one row, and its source tag and legend fold away until asked for, so
   * the two cards leave the map and the divider's grip in view (#144). On a wide screen they show.
   * CompareMap holds this, so only one card is open at a time (#158). */
  open: boolean
  onOpen: (open: boolean) => void
  /** Below 900 px, the most the open tag and legend may take, in px: they scroll past it (#158). */
  detailsMax: number
}) {
  const layer = layers.find((l) => l.id === value)
  const dash = layer ? (outlineDashes(layers)[layer.id] ?? null) : null
  const detailsId = useId()
  return (
    <div className="pointer-events-auto flex min-w-0 flex-col gap-1 rounded-lg border bg-background/95 px-2.5 py-2 shadow-md max-[900px]:py-1.5">
      <div className="flex min-w-0 items-center gap-1">
      <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase max-[900px]:flex-row max-[900px]:items-center max-[900px]:gap-2">
        {/* One width for "Left" and "Right" on a phone, so the two lists line up. */}
        <span className="max-[900px]:w-10 max-[900px]:shrink-0">{label}</span>
        <select
          className="h-8 max-w-full min-w-0 rounded-md border max-[900px]:flex-1 border-input bg-background px-2 text-[13px] font-medium tracking-normal text-foreground normal-case shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 min-[901px]:hidden"
          aria-label={`Legend of the ${label.toLowerCase()} layer`}
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => onOpen(!open)}
        >
          <ChevronDownIcon aria-hidden="true" className={cn('transition-transform', open && 'rotate-180')} />
        </Button>
      )}
      </div>
      {layer && (
        <div
          id={detailsId}
          data-legend-details={open ? 'open' : undefined}
          style={{ '--details-max': `${detailsMax}px` } as CSSProperties}
          className={cn(
            'flex flex-col gap-1 max-[900px]:max-h-(--details-max) max-[900px]:overflow-y-auto',
            !open && 'max-[900px]:hidden',
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-2">
            <SourceTag item={layer} />
            {/* On a phone the credits name the source, and the map needs the room. */}
            <span className="max-[600px]:hidden">{layer.source_name}</span>
          </div>
          {/* Each compared layer keeps its legend, whatever is ticked in the sidebar (FR-04). */}
          <div className="pt-0.5 min-[901px]:max-h-28 min-[901px]:overflow-y-auto">
            <LayerLegend layer={layer} dash={dash} />
          </div>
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
  // Below 900 px the credits start folded behind the "i" button, with "© OpenStreetMap" beside it,
  // as the map's own credits do (credits.ts, D-21, #144). The button opens them; touching either map,
  // the zoom buttons or the divider folds them again. On a wide screen they always show.
  const [creditsOpen, setCreditsOpen] = useState(false)
  const foldCredits = () => setCreditsOpen(false)
  const creditsId = useId()
  // Below 900 px one picker card at a time shows its tag and legend (#158).
  const [legend, setLegend] = useState<'left' | 'right' | null>(null)
  // Where the picker cards end, from the top of the map, with and without the open legend, and the
  // map's height. An open legend makes a card taller, so the grip below 900 px follows the cards
  // down, and the legend scrolls rather than push the grip under the credits or off the map (#158).
  const pickers = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ end: 0, folded: 0, height: 0 })
  const hasPair = layers.some((layer) => layer.id === pair.left) && layers.some((layer) => layer.id === pair.right)
  useEffect(() => {
    const el = pickers.current
    const frame = box.current
    if (!el || !frame) return
    const measure = () => {
      const end = el.offsetTop + el.offsetHeight
      const details = el.querySelector<HTMLElement>('[data-legend-details="open"]')
      const folded = details ? end - details.offsetHeight - DETAILS_GAP : end
      const height = frame.clientHeight
      setRoom((was) => (was.end === end && was.folded === folded && was.height === height ? was : { end, folded, height }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [hasPair])
  const grip = gripRoom(room)
  const left = layers.find((layer) => layer.id === pair.left)
  const right = layers.find((layer) => layer.id === pair.right)
  if (!left || !right) return null

  const moveTo = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    setPosition(clampDivider(((clientX - rect.left) / rect.width) * 100))
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    foldCredits()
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
    foldCredits()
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
      <div className="absolute inset-0" onPointerDown={foldCredits} onWheel={foldCredits}>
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
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 0 0 ${position}%)` }}
        onPointerDown={foldCredits}
        onWheel={foldCredits}
      >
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
        className="compare-divider peer absolute top-0 bottom-0 z-10 w-8 -translate-x-1/2 cursor-ew-resize touch-none outline-none"
        style={{ left: `${position}%` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-background shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" />
      </div>
      {/* The grip. Below 900 px it sits a little above the middle, under the picker cards, but never
          lower than just above the folded credits, so it stays on the map (#144, #158). It is drawn
          above the cards, so on a very short map an open legend's last pixels go under it rather than
          the grip under the card, and it drags the divider as the line does. */}
      <span
        aria-hidden="true"
        data-testid="compare-grip"
        style={{ left: `${position}%`, '--grip-min': `${grip.min}px`, '--grip-max': `${grip.max}px` } as CSSProperties}
        className="absolute top-1/2 z-10 flex size-8 max-[900px]:z-30 -translate-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border bg-background shadow-md transition-transform max-[900px]:top-[min(max(40%,132px,var(--grip-min)),var(--grip-max))] hover:scale-110 active:scale-95 peer-hover:scale-110 peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50 peer-active:scale-95"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <ArrowLeftRightIcon className="size-4" />
      </span>

      <div className="absolute top-3 right-3 z-20 flex flex-col overflow-hidden rounded-md border bg-background shadow-md">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-none"
          aria-label="Zoom in"
          onClick={() => {
            foldCredits()
            leftMap?.zoomIn()
          }}
        >
          <PlusIcon aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-none border-t"
          aria-label="Zoom out"
          onClick={() => {
            foldCredits()
            leftMap?.zoomOut()
          }}
        >
          <MinusIcon aria-hidden="true" />
        </Button>
      </div>

      {/* The credits of the basemap and of both layers (FR-20), whatever the divider covers. Below
          900 px they fold to "© OpenStreetMap" beside an "i" button, like the map's own (#144). */}
      <div className="compare-credits absolute right-0 bottom-0 z-20 max-w-full">
        <p
          id={creditsId}
          className={cn(
            'bg-background/80 px-1.5 py-0.5 text-right text-[12px] leading-[18px] text-foreground/75',
            'max-[900px]:m-2.5 max-[900px]:rounded-xl max-[900px]:bg-background max-[900px]:py-1 max-[900px]:pr-9 max-[900px]:pl-2.5 max-[900px]:shadow-md',
          )}
        >
          ©{' '}
          <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
            OpenStreetMap
          </a>
          <span className={cn(!creditsOpen && 'max-[900px]:hidden')}>
            {' '}
            contributors | Left: {left.attribution} | Right: {right.attribution}
          </span>
        </p>
        <button
          type="button"
          aria-label="Map credits"
          aria-expanded={creditsOpen}
          aria-controls={creditsId}
          className="absolute right-3.5 bottom-3.5 flex size-7 items-center justify-center rounded-full bg-background text-foreground/75 shadow-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 min-[901px]:hidden"
          onClick={() => setCreditsOpen((open) => !open)}
        >
          <InfoIcon aria-hidden="true" className="size-4" />
        </button>
      </div>

      {/* Below the address search, which floats at the top of the map (#145). On a phone the
          search hides during a comparison, so the pickers take the top. */}
      <div ref={pickers} className="pointer-events-none absolute top-[68px] right-14 left-3 z-20 max-[900px]:top-3 flex items-start justify-between gap-2 max-[600px]:right-12 max-[600px]:flex-col">
        <div className="flex min-w-0 max-w-[45%] items-start gap-1.5 max-[600px]:max-w-full">
          <LayerPicker
            label="Left"
            layers={layers}
            value={left.id}
            other={right.id}
            onChange={(id) => onPair({ left: id, right: right.id })}
            open={legend === 'left'}
            onOpen={(open) => setLegend(open ? 'left' : null)}
            detailsMax={grip.detailsMax}
          />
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
          <LayerPicker
            label="Right"
            layers={layers}
            value={right.id}
            other={left.id}
            onChange={(id) => onPair({ left: left.id, right: id })}
            open={legend === 'right'}
            onOpen={(open) => setLegend(open ? 'right' : null)}
            detailsMax={grip.detailsMax}
          />
        </div>
      </div>
    </div>
  )
}
