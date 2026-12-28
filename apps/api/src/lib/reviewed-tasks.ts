// What an assessor has decided about a worker's clips, for one trade. Follows the same rules as
// reviewItems() and itemDecision() in apps/web/src/lib/review.js.
import { criteriaFor } from '@pos/shared'
import type { ReviewedClip } from '../ports.ts'

export function reviewedTasks(clips: ReviewedClip[], trade: string): { approved: number; undecided: number } {
  const unitOf = new Map(criteriaFor(trade).map((c) => [c.id, c.unitId]))
  const approved = new Set<string>()
  let undecided = 0
  for (const clip of clips) {
    if (clip.status !== 'submitted') continue
    const ids = new Set([clip.criterionId, ...(clip.analysis?.matches ?? []).map((m) => m.criterion_id)])
    for (const id of ids) {
      if (!unitOf.has(id) || (clip.unitId && unitOf.get(id) !== clip.unitId)) continue
      const status = clip.decision?.items ? clip.decision.items[id]?.status : clip.decision?.status
      if (!status) undecided++
      else if (status === 'approved') approved.add(id)
    }
  }
  return { approved: approved.size, undecided }
}
