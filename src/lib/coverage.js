import { checklist, filmable, unitCriteria } from './checklist'
import { STRONG_CONFIDENCE } from './analysis'

export { STRONG_CONFIDENCE }

const usable = (clip) => clip.analysis?.quality?.usable && clip.decision?.status !== 'rejected'

/**
 * Fixed rule, not Gemini (see checklist.coverage_rule):
 *  covered = a usable clip has a strong match (or the assessor approved it)
 *  weak    = only partial / low-confidence matches, or Gemini flagged weak
 *  missing = no clip
 */
export function criterionStatus(criterionId, clips) {
  let best = 'missing'
  for (const clip of clips) {
    if (!usable(clip)) continue
    for (const m of clip.analysis.matches || []) {
      if (m.criterion_id !== criterionId) continue
      if (clip.decision?.status === 'approved') return 'covered'
      if (m.strength === 'strong' && m.confidence >= STRONG_CONFIDENCE) return 'covered'
      best = 'weak'
    }
  }
  return best
}

export function coverage(clips) {
  return checklist.units.map((u) => {
    const items = unitCriteria(u.id).map((c) => ({ ...c, status: criterionStatus(c.id, clips) }))
    const covered = items.filter((c) => c.status === 'covered').length
    const anyEvidence = items.some((c) => c.status !== 'missing')
    const status = items.length && covered === items.length ? 'covered' : anyEvidence ? 'weak' : 'missing'
    return { ...u, criteria: items, covered, total: items.length, status }
  })
}

export function totals(clips) {
  const s = filmable.map((c) => criterionStatus(c.id, clips))
  return {
    covered: s.filter((x) => x === 'covered').length,
    weak: s.filter((x) => x === 'weak').length,
    missing: s.filter((x) => x === 'missing').length,
    total: s.length,
  }
}

/** Next prompt: lowest unit, element, criterion that is missing; then the first weak one. */
export function nextCriterion(clips) {
  const withStatus = filmable.map((c) => ({ ...c, status: criterionStatus(c.id, clips) }))
  return withStatus.find((c) => c.status === 'missing') || withStatus.find((c) => c.status === 'weak') || null
}

export function toSeconds(mmss) {
  const parts = String(mmss || '0:0').split(':').map(Number)
  return parts.reduce((acc, n) => acc * 60 + (n || 0), 0)
}
