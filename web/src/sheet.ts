/** How much of a phone screen the panel sheet covers, from the map's bottom edge. */
export type Sheet = 'peek' | 'half' | 'full'

const ORDER: Sheet[] = ['peek', 'half', 'full']

/** One size up or down, stopping at the ends. */
export function stepSheet(sheet: Sheet, direction: 1 | -1): Sheet {
  const i = ORDER.indexOf(sheet) + direction
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))]
}

/** A tap on the handle: peek opens to half, half grows to full, full goes back to the map. */
export function tapSheet(sheet: Sheet): Sheet {
  return sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek'
}

/** How far a drag on the handle must go, in pixels, to change the size. */
export const DRAG_STEP_PX = 40

/** The rows of the area under the top bar below 900 px: the map behind everything, then the
 * sheet's switch, then its panel, then the disclaimer, which stays in view in every size (FR-21).
 * The same four tracks in every size, so the change animates. */
export const SHEET_ROWS: Record<Sheet, string> = {
  peek: 'max-[900px]:grid-rows-[minmax(0,1fr)_auto_0%_auto]',
  half: 'max-[900px]:grid-rows-[minmax(0,1fr)_auto_42%_auto]',
  full: 'max-[900px]:grid-rows-[minmax(0,1fr)_auto_calc(100%-10rem)_auto]',
}

/** While two layers are compared, the full sheet leaves the map this tall, so the picker cards, the
 * divider's grip and the credits fit on it (#159): all but the top 26 rem, about 320 px of map at
 * 390 x 844. On a short phone that would be smaller than half, so it is never less than half's 42 %. */
export const COMPARE_FULL_ROWS = 'max-[900px]:grid-rows-[minmax(0,1fr)_auto_max(42%,calc(100%-26rem))_auto]'

/** The rows for a sheet size: the same as SHEET_ROWS, except full while comparing. */
export function sheetRows(sheet: Sheet, comparing: boolean): string {
  return sheet === 'full' && comparing ? COMPARE_FULL_ROWS : SHEET_ROWS[sheet]
}
