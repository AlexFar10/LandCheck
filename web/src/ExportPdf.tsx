import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileDownIcon, LoaderCircleIcon, RotateCwIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ApiError } from './api'
import { ExportReport } from './ExportReport'
import { prepareReport, reportTitle, type ExportRequest, type Report } from './prepareReport'

/** PRD LC-34. */
export const EXPORT_TIMEOUT_MS = 60_000
const TIMED_OUT = 'It took longer than 60 seconds.'

type State =
  | { kind: 'idle' }
  | { kind: 'preparing' }
  | { kind: 'printing'; report: Report }
  | { kind: 'failed'; reason: string | null }

interface Props extends ExportRequest {
  /** True when the error was a lost session and the sign-in screen takes over. */
  onAuthError: (err: unknown) => boolean
  /** For the button, e.g. full width at the bottom of the evidence panel (#145). */
  className?: string
}

/** The "Export PDF" button. It loads the whole report first and only then opens the browser's
 * print dialog, where "Save as PDF" makes the file. A failure prints nothing. */
export function ExportPdf({ onAuthError, className, ...request }: Props) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const running = useRef<AbortController | null>(null)

  useEffect(() => () => running.current?.abort(), [])

  const start = async () => {
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, EXPORT_TIMEOUT_MS)
    setState({ kind: 'preparing' })
    try {
      const report = await prepareReport(request, controller.signal)
      controller.signal.throwIfAborted()
      setState({ kind: 'printing', report })
    } catch (err) {
      // Cancelled or unmounted: nothing to report.
      if (controller.signal.aborted && !timedOut) return
      if (!timedOut && onAuthError(err)) return
      const reason = timedOut ? TIMED_OUT : err instanceof ApiError ? err.message : null
      setState({ kind: 'failed', reason })
      // Stops the requests that are still running.
      controller.abort()
    } finally {
      clearTimeout(timer)
    }
  }

  const close = () => {
    running.current?.abort()
    setState({ kind: 'idle' })
  }

  return (
    <>
      <Button variant="outline" className={className} onClick={() => void start()}>
        <FileDownIcon aria-hidden="true" />
        Export PDF
      </Button>
      <Dialog
        open={state.kind === 'preparing' || state.kind === 'failed'}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <DialogContent className="max-w-[420px] gap-4 p-5">
          <DialogTitle>Export PDF</DialogTitle>
          {state.kind === 'failed' ? (
            <>
              <Alert variant="destructive" role="alert">
                <DialogDescription className="flex items-start gap-2 text-sm leading-5 font-medium text-danger">
                  <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  The export failed. No PDF was created.
                </DialogDescription>
                {state.reason && <p className="text-[13px] leading-5">{state.reason}</p>}
              </Alert>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={close}>
                  Close
                </Button>
                <Button onClick={() => void start()}>
                  <RotateCwIcon aria-hidden="true" />
                  Try again
                </Button>
              </div>
            </>
          ) : (
            <>
              <DialogDescription role="status" className="flex items-start gap-2 leading-5">
                <LoaderCircleIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none"
                />
                Preparing the PDF. This can take up to 60 seconds. Keep this tab open. The print
                window opens when it is ready: choose "Save as PDF" there.
              </DialogDescription>
              <div className="flex justify-end">
                <Button variant="outline" onClick={close}>
                  Cancel
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      {state.kind === 'printing' && (
        <PrintReport
          report={state.report}
          onDone={() => setState({ kind: 'idle' })}
          onError={() => setState({ kind: 'failed', reason: null })}
        />
      )}
    </>
  )
}

/** Puts the report on the page, prints it once its image and fonts are ready, and removes it. */
function PrintReport({
  report,
  onDone,
  onError,
}: {
  report: Report
  onDone: () => void
  onError: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onDone, onError })
  useEffect(() => {
    callbacks.current = { onDone, onError }
  }, [onDone, onError])

  useEffect(() => {
    let cancelled = false
    const pageTitle = document.title
    const done = () => callbacks.current.onDone()
    const print = async () => {
      // jsdom has neither decode nor document.fonts.
      const images = [...(container.current?.querySelectorAll('img') ?? [])]
      await Promise.all(images.map((image) => image.decode?.()))
      await document.fonts?.ready
      if (cancelled) return
      document.title = reportTitle(report)
      // Some browsers return from print() before the dialog closes, so wait for the event.
      window.addEventListener('afterprint', done, { once: true })
      window.print()
    }
    print().catch(() => {
      if (!cancelled) callbacks.current.onError()
    })
    return () => {
      cancelled = true
      window.removeEventListener('afterprint', done)
      document.title = pageTitle
    }
  }, [report])

  return createPortal(
    <div ref={container} className="print-report">
      <ExportReport report={report} />
    </div>,
    document.body,
  )
}
