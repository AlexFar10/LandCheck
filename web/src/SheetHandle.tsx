import { useRef, type PointerEvent } from 'react'
import { DRAG_STEP_PX, stepSheet, tapSheet, type Sheet } from './sheet'

const LABEL: Record<Sheet, string> = {
  peek: 'Open the panel',
  half: 'Enlarge the panel',
  full: 'Show the map',
}

/** The grip at the top of the phone sheet. Tap it to change the size, or drag it up or down. */
export function SheetHandle({ sheet, onSheet }: { sheet: Sheet; onSheet: (next: Sheet) => void }) {
  const start = useRef<number | null>(null)
  const dragged = useRef(false)

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    start.current = event.clientY
    dragged.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (start.current === null) return
    const dy = event.clientY - start.current
    start.current = null
    if (Math.abs(dy) < DRAG_STEP_PX) return
    // Up makes the sheet bigger. The click that follows the drag is ignored.
    dragged.current = true
    onSheet(stepSheet(sheet, dy < 0 ? 1 : -1))
  }

  return (
    <button
      type="button"
      aria-label={LABEL[sheet]}
      aria-expanded={sheet !== 'peek'}
      className="sheet-handle -mt-1 mb-1 flex h-5 w-full cursor-grab touch-none items-center justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null
      }}
      onClick={() => {
        if (dragged.current) {
          dragged.current = false
          return
        }
        onSheet(tapSheet(sheet))
      }}
    >
      <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-border" />
    </button>
  )
}
