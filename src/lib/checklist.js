// Competency checklist (NVQ L4 Cook). Source of truth: src/data/cook-l4-checklist.json,
// maintained by the content role. Built from the TVEC workbook until the official NCS arrives.
import data from '../data/cook-l4-checklist.json'
import { flattenCriteria, instructionFor, t } from './checklist-core'

export { t, instructionFor }
export const checklist = data
export const LANGS = ['si', 'ta', 'en']

/** Flat list of every criterion, with unit and element context. */
export const criteria = flattenCriteria(data)

export const filmable = criteria.filter((c) => c.filmable)
export const findCriterion = (id) => criteria.find((c) => c.id === id)
export const findUnit = (id) => data.units.find((u) => u.id === id)
export const unitCriteria = (unitId, onlyFilmable = true) =>
  criteria.filter((c) => c.unitId === unitId && (!onlyFilmable || c.filmable))
export const knowledgeQuestions = data.knowledge_check?.questions || []
