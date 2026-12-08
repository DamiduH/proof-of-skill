// Competency checklist (NVQ L4 Cook). Source of truth: packages/shared/src/data/cook-l4-checklist.json,
// maintained by the content role. Built from the TVEC workbook until the official NCS arrives.
import { checklist as data, criteria, findCriterion, instructionFor, t } from '@pos/shared'

export { t, instructionFor, criteria, findCriterion }
export const checklist = data
export const LANGS = ['si', 'ta', 'en']

export const filmable = criteria.filter((c) => c.filmable)
export const findUnit = (id) => data.units.find((u) => u.id === id)
export const unitCriteria = (unitId, onlyFilmable = true) =>
  criteria.filter((c) => c.unitId === unitId && (!onlyFilmable || c.filmable))
export const knowledgeQuestions = data.knowledge_check?.questions || []
