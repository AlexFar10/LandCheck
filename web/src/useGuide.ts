import { useCallback, useState } from 'react'
import { shouldOpenGuide, type GuideRecord } from './tourSchedule'
import { readGuide, writeGuide } from './tourStorage'

/** The guided manual's state: which step is open (null when closed), the reminder setting, and
 * whether this browser keeps them. It opens by itself when tourSchedule.ts says so. */
export function useGuide() {
  const [initial] = useState(() => {
    const stored = readGuide()
    const now = Date.now()
    if (!shouldOpenGuide(stored.record, now)) return { ...stored, open: false }
    // The guide that opens by itself counts as shown now. Writing the same time twice (React's
    // strict mode runs this twice in development) does no harm.
    const record = { ...stored.record, lastShown: now }
    return { record, saved: stored.saved && writeGuide(record), open: true }
  })
  const [record, setRecord] = useState<GuideRecord>(initial.record)
  const [saved, setSaved] = useState(initial.saved)
  const [step, setStep] = useState<number | null>(initial.open ? 0 : null)

  const save = useCallback((next: GuideRecord) => {
    setRecord(next)
    // Blocked storage keeps the setting for this visit only, and Settings says so.
    setSaved(writeGuide(next))
  }, [])

  const open = () => {
    setStep(0)
    save({ ...record, lastShown: Date.now() })
  }

  const close = useCallback(() => setStep(null), [])

  return {
    step,
    setStep,
    open,
    close,
    remind: record.remind,
    setRemind: (remind: boolean) => save({ ...record, remind }),
    saved,
  }
}
