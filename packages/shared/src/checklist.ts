// Trade checklists. Source of truth: data/<trade>-l4-checklist.json, owned by the content role.
// Cook is built from the TVEC workbook; Electrician is a team draft from TVEC's public past papers.
// To add a trade: docs/adding-a-trade.md.
import cookData from './data/cook-l4-checklist.json' with { type: 'json' }
import electricianData from './data/electrician-l4-checklist.json' with { type: 'json' }
import { flattenCriteria } from './checklist-core.ts'
import type { Checklist, Criterion } from './types.ts'

const COOK = cookData as unknown as Checklist
export const CHECKLISTS: Record<string, Checklist> = {
  cook: COOK,
  electrician: electricianData as unknown as Checklist,
}
export const DEFAULT_TRADE = 'cook'
export const TRADES = Object.values(CHECKLISTS).map((c) => c.trade)

/** The checklist for a trade id (a profile's `trade`), Cook when unknown or missing. */
export const checklistFor = (tradeId: string | null | undefined): Checklist =>
  CHECKLISTS[tradeId || DEFAULT_TRADE] ?? COOK

const COOK_CRITERIA = flattenCriteria(COOK)
const criteriaByTrade: Record<string, Criterion[]> = Object.fromEntries(
  Object.entries(CHECKLISTS).map(([id, c]) => [id, flattenCriteria(c)]),
)
export const criteriaFor = (tradeId: string | null | undefined): Criterion[] =>
  criteriaByTrade[tradeId || DEFAULT_TRADE] ?? COOK_CRITERIA

/** The default (Cook) checklist, kept for eval/ and older imports. */
export const checklist: Checklist = COOK
/** Every criterion of every trade. Ids are unique across trades (Cook M01..., Electrician E40S001U01...). */
export const criteria: Criterion[] = Object.values(criteriaByTrade).flat()
export const findCriterion = (id: string | null | undefined): Criterion | undefined =>
  criteria.find((c) => c.id === id)
