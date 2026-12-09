import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { placeCard, type Box } from './tourLayout'
import { stepLabel, type TourStep } from './tourSteps'

interface Props {
  steps: TourStep[]
  step: number
  onStep: (step: number) => void
  onClose: () => void
  /** Below 900 px, shows the sheet tab that holds a step's target. */
  onPanel: (panel: 'layers' | 'evidence') => void
}

const SPOT_PAD = 4

/** The ring around the target, a little larger than it but kept on screen, so a panel at the
 * window's edge still shows its whole ring. */
function spotlight(target: Box, view: { width: number; height: number }) {
  const top = Math.max(2, target.top - SPOT_PAD)
  const left = Math.max(2, target.left - SPOT_PAD)
  const bottom = Math.min(view.height - 2, target.top + target.height + SPOT_PAD)
  const right = Math.min(view.width - 2, target.left + target.width + SPOT_PAD)
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

function sameBox(a: Box | null, b: Box | null) {
  return a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)
}

/** Where the step's element is on screen, or null when it is missing or hidden. */
function measure(target: string | null): Box | null {
  if (!target) return null
  const rect = document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect()
  if (!rect || rect.width === 0 || rect.height === 0) return null
  return {
    top: Math.round(rect.top),
    left: Math.round(rect.left),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  }
}

/** The guided manual (#137): one card per step, next to a ring around the part of the screen it
 * explains. It is not modal, so the app stays usable behind it. Esc closes it, the arrow keys
 * move between steps, and focus goes back where it was when it closes. */
export function Tour({ steps, step, onStep, onClose, onPanel }: Props) {
  const current = steps[step]
  const last = step === steps.length - 1
  const card = useRef<HTMLDivElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const [target, setTarget] = useState<Box | null>(null)
  const [cardHeight, setCardHeight] = useState(220)
  const [view, setView] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))

  // Focus moves into the card, and back to where it was (or to Settings) when the guide closes.
  useEffect(() => {
    const before = document.activeElement
    card.current?.focus()
    return () => {
      const back =
        before instanceof HTMLElement && before !== document.body && before.isConnected
          ? before
          : document.querySelector<HTMLElement>('[data-tour="settings"]')
      back?.focus()
    }
  }, [])

  // On a phone, the sheet shows the panel the step points at.
  const panel = current.panel
  useEffect(() => {
    if (panel) onPanel(panel)
  }, [step, panel, onPanel])

  // Follows the target as panels open, the sheet glides or the window changes size.
  useLayoutEffect(() => {
    let frame = 0
    const update = () => {
      setTarget((prev) => {
        const next = measure(current.target)
        return sameBox(prev, next) ? prev : next
      })
      const height = card.current ? Math.round(card.current.getBoundingClientRect().height) : 0
      if (height > 0) setCardHeight((prev) => (prev === height ? prev : height))
      setView((prev) =>
        prev.width === window.innerWidth && prev.height === window.innerHeight
          ? prev
          : { width: window.innerWidth, height: window.innerHeight },
      )
      if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(update)
    }
    update()
    return () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
    }
  }, [current.target])

  // Esc closes the guide from anywhere, before the app's own Esc (which clears the selection).
  // A dialog or popover opened over the guide closes first.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const others = Array.from(document.querySelectorAll('[role="dialog"]')).some(
        (el) => !el.hasAttribute('data-tour-card'),
      )
      if (others) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const next = () => (last ? onClose() : onStep(step + 1))
  const back = () => {
    if (step === 0) return
    // Back disappears on the first step, so focus goes to Next.
    if (step === 1) nextButton.current?.focus()
    onStep(step - 1)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      next()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      back()
    }
  }

  const place = placeCard(target, { height: cardHeight }, view)

  return (
    <>
      {target ? (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          className="tour-spot pointer-events-none fixed z-40 rounded-lg ring-2 ring-primary"
          style={{ ...spotlight(target, view), boxShadow: '0 0 0 9999px rgb(15 23 42 / 0.28)' }}
        />
      ) : (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 bg-primary/28" />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        data-tour-card=""
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="tour-card fixed z-50 flex flex-col gap-2 rounded-lg border bg-background p-4 shadow-xl outline-none"
        style={{ top: place.top, left: place.left, width: place.width }}
      >
        <div className="-mt-1 -mr-2 flex items-center justify-between gap-2">
          <p className="font-mono text-[11.5px] tracking-wide text-muted-foreground">{stepLabel(step, steps.length)}</p>
          <Button variant="ghost" size="icon" aria-label="Close the guide" aria-keyshortcuts="Escape" onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <div aria-live="polite" className="flex flex-col gap-1.5">
          <span className="sr-only">{stepLabel(step, steps.length)}. </span>
          <h2 id="tour-title" className="text-[15px] leading-5 font-semibold">
            {current.title}
          </h2>
          <p id="tour-body" className="text-[13px] leading-5 text-ink-2">
            {current.body}
          </p>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          {last ? (
            <span />
          ) : (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Skip
            </Button>
          )}
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" aria-keyshortcuts="ArrowLeft" onClick={back}>
                Back
              </Button>
            )}
            <Button ref={nextButton} size="sm" aria-keyshortcuts="ArrowRight" onClick={next}>
              {last ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
