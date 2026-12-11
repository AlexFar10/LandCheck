import { NEW_GUIDE, parseGuideRecord, type GuideRecord } from './tourSchedule'

/** One key per browser, not per account: the record holds no email or anything derived from
 * one, it is read synchronously before the first paint, and the Settings popover can say
 * plainly that it is kept in this browser. */
export const GUIDE_STORAGE_KEY = 'landcheck.guide.v1'

/** The stored record, and whether this browser lets the app read its storage. Storage can be
 * blocked (private modes, site settings), so a failure means a new browser, never an error. */
export function readGuide(): { record: GuideRecord; saved: boolean } {
  try {
    return { record: parseGuideRecord(window.localStorage.getItem(GUIDE_STORAGE_KEY)), saved: true }
  } catch {
    return { record: NEW_GUIDE, saved: false }
  }
}

/** Stores the record. False when the browser refused, so the app can say the setting is not kept. */
export function writeGuide(record: GuideRecord): boolean {
  try {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}
