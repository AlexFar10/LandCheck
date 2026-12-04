import { LoaderCircleIcon } from 'lucide-react'

interface Props {
  /** Titles of the visible layers whose tiles are still arriving. */
  titles: string[]
}

/**
 * A badge over the map while tiles are arriving, so the user does not read a half-drawn map as
 * empty. The layer panel announces the same state to screen readers, so this one is hidden
 * from them.
 */
export function MapLoading({ titles }: Props) {
  if (titles.length === 0) return null
  const text = titles.length === 1 ? `Loading ${titles[0]}…` : `Loading ${titles.length} layers…`
  // Top right, under the zoom buttons and the scale, so it never covers the legend (top left) or
  // the sample label (top centre).
  return (
    <div
      className="map-loading pointer-events-none absolute top-[132px] right-2.5 z-10 flex max-w-[calc(100%-320px)] items-center gap-2 rounded-full border bg-background/95 px-3 py-1.5 text-xs whitespace-nowrap text-ink-2 shadow-md"
      aria-hidden="true"
      data-testid="map-loading"
    >
      <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
      <span className="truncate">{text}</span>
    </div>
  )
}
