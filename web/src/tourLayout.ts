/** Where the guide's step card goes, next to the part of the screen it points at (Tour.tsx). */

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Space between the card and what it points at, and between the card and the screen's edge. */
export const GAP = 12
export const EDGE = 16
export const CARD_WIDTH = 340
/** Below this width the card spans the screen, at its top or bottom. */
export const PHONE_MAX = 640

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/** The card's top, left and width. `target` is null for a step that points at nothing, or when
 * its element is not on screen: the card is then centred. */
export function placeCard(
  target: Box | null,
  card: { height: number },
  view: { width: number; height: number },
): { top: number; left: number; width: number } {
  const phone = view.width < PHONE_MAX
  const width = phone ? view.width - 2 * EDGE : Math.min(CARD_WIDTH, view.width - 2 * EDGE)
  const h = card.height
  const maxTop = Math.max(EDGE, view.height - h - EDGE)
  const maxLeft = Math.max(EDGE, view.width - width - EDGE)
  if (!target) return { top: clamp((view.height - h) / 2, EDGE, maxTop), left: (view.width - width) / 2, width }

  // On a phone the card sits at the top or bottom, away from what it points at.
  if (phone) {
    const middle = target.top + target.height / 2
    return { top: middle > view.height / 2 ? EDGE : maxTop, left: EDGE, width }
  }

  const right = target.left + target.width
  const bottom = target.top + target.height
  const sides = {
    right: () =>
      view.width - right - GAP - EDGE >= width && { top: clamp(target.top, EDGE, maxTop), left: right + GAP, width },
    left: () =>
      target.left - GAP - EDGE >= width && {
        top: clamp(target.top, EDGE, maxTop),
        left: target.left - GAP - width,
        width,
      },
    below: () =>
      view.height - bottom - GAP - EDGE >= h && {
        top: bottom + GAP,
        left: clamp(right - width, EDGE, maxLeft),
        width,
      },
    above: () =>
      target.top - GAP - EDGE >= h && {
        top: target.top - GAP - h,
        left: clamp(right - width, EDGE, maxLeft),
        width,
      },
  }
  // A short strip (a header row, the footer) gets the card above or below it, a tall panel
  // beside it.
  const order: (keyof typeof sides)[] =
    target.height < 120 ? ['below', 'above', 'right', 'left'] : ['right', 'left', 'below', 'above']
  for (const side of order) {
    const placed = sides[side]()
    if (placed) return placed
  }
  // Nothing fits outside (the map fills most of the screen): the card goes in its middle.
  return {
    top: clamp(target.top + (target.height - h) / 2, EDGE, maxTop),
    left: clamp(target.left + (target.width - width) / 2, EDGE, maxLeft),
    width,
  }
}
