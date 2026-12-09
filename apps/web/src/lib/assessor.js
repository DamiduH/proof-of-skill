// Shared helpers for the assessor list and candidate pages.
import { itemDecision, reviewItems } from './review'

export const firstChar = (s) => ([...(String(s || '').trim())][0] || '?').toUpperCase()

/** Short reference shown to assessors, same prefix as the portfolio reference. */
export const candidateRef = (uid) => `POS-${String(uid || '').slice(0, 6).toUpperCase()}`

export const tsMillis = (ts) =>
  ts?.toMillis ? ts.toMillis() : ts?.toDate ? ts.toDate().getTime() : ts?.seconds ? ts.seconds * 1000 : typeof ts === 'number' ? ts : ts ? Date.parse(ts) || 0 : 0

export const fmtDay = (ts) => {
  const ms = tsMillis(ts)
  return ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–'
}

/** Item counts by decision across clips: { pending, approved, rejected }. */
export function itemCounts(clips) {
  const n = { pending: 0, approved: 0, rejected: 0 }
  for (const c of clips) for (const i of reviewItems(c)) n[itemDecision(c, i.criterionId)?.status || 'pending']++
  return n
}
