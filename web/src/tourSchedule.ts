/** When the guided manual (Tour.tsx) opens by itself (#137). Pure: the caller passes `now`. */

/** The guide opens again when this many days have passed since it was last shown. */
export const REMIND_EVERY_DAYS = 14
export const REMIND_EVERY_MS = REMIND_EVERY_DAYS * 86_400_000

/** What this browser remembers about the guide. */
export interface GuideRecord {
  /** When the guide was last shown, in ms since 1970, or null if never. */
  lastShown: number | null
  /** The "Show the guide every 2 weeks" setting. */
  remind: boolean
}

/** A browser that has never seen the guide. */
export const NEW_GUIDE: GuideRecord = { lastShown: null, remind: true }

/** True when the guide should open by itself: on the first visit, and again once 14 days have
 * passed since it was last shown, unless the reminder is switched off. A last-shown time in the
 * future cannot be right (the clock was changed), so the guide opens and records a new one. */
export function shouldOpenGuide(record: GuideRecord, now: number): boolean {
  if (!record.remind) return false
  if (record.lastShown === null || record.lastShown > now) return true
  return now - record.lastShown >= REMIND_EVERY_MS
}

/** Reads a stored record. Anything missing or malformed counts as a new browser. */
export function parseGuideRecord(raw: string | null): GuideRecord {
  if (raw === null) return NEW_GUIDE
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return NEW_GUIDE
  }
  if (typeof value !== 'object' || value === null) return NEW_GUIDE
  const { lastShown, remind } = value as Record<string, unknown>
  return {
    lastShown: typeof lastShown === 'number' && Number.isFinite(lastShown) ? lastShown : null,
    remind: typeof remind === 'boolean' ? remind : true,
  }
}
