// Competency checklists, one per trade. Source of truth: packages/shared/src/data/<trade>-l4-checklist.json,
// maintained by the content role. The "active" trade follows whose portfolio is on screen: the
// signed-in worker's own, or the candidate an assessor has open. Call setActiveTrade before rendering.
import { checklistFor, criteria as allCriteria, criteriaFor, DEFAULT_TRADE, findCriterion, instructionFor, t, TRADES } from '@pos/shared'

export { t, instructionFor, findCriterion, TRADES, checklistFor }
export const LANGS = ['si', 'ta', 'en']

// Live bindings: modules that import these see the new values after setActiveTrade.
export let activeTrade = DEFAULT_TRADE
export let checklist = checklistFor(DEFAULT_TRADE)
export let criteria = criteriaFor(DEFAULT_TRADE)
export let filmable = criteria.filter((c) => c.filmable)
export let knowledgeQuestions = checklist.knowledge_check?.questions || []

/** Switch the trade the screens show. Unknown or empty ids fall back to Cook. Cheap to call on every render. */
export function setActiveTrade(tradeId) {
  const next = checklistFor(tradeId)
  if (next.trade.id === activeTrade) return
  activeTrade = next.trade.id
  checklist = next
  criteria = criteriaFor(activeTrade)
  filmable = criteria.filter((c) => c.filmable)
  knowledgeQuestions = checklist.knowledge_check?.questions || []
}

export const findUnit = (id) => TRADES.flatMap((tr) => checklistFor(tr.id).units).find((u) => u.id === id)
// Unit ids are unique across trades, so this works whichever trade is active.
export const unitCriteria = (unitId, onlyFilmable = true) =>
  allCriteria.filter((c) => c.unitId === unitId && (!onlyFilmable || c.filmable))
