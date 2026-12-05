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
  return (
    <div className="map-loading" aria-hidden="true" data-testid="map-loading">
      <span className="spinner" />
      {text}
    </div>
  )
}
