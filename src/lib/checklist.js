// Competency checklist (NVQ L4 Cook). Source of truth: src/data/cook-l4-checklist.json,
// maintained by the content role. Built from the TVEC workbook until the official NCS arrives.
import data from '../data/cook-l4-checklist.json'

export const checklist = data
export const LANGS = ['si', 'ta', 'en']

// Pick a localized string from { en, si, ta } with English fallback.
export const t = (obj, lang) => (obj && (obj[lang] || obj.en)) || ''

/** Flat list of every criterion, with unit and element context. */
export const criteria = data.units.flatMap((u) =>
  u.elements.flatMap((e) =>
    e.criteria.map((c) => ({
      id: c.id,
      unitId: u.id,
      unitTitle: u.title,
      elementId: e.id,
      elementTitle: e.title_en,
      text: c.text_en,
      label: c.label,
      filmable: Boolean(c.filmable),
      prompt: c.prompt || null,
      lookFor: c.look_for || [],
      seconds: c.suggested_clip_seconds || 60,
      evidence: c.evidence || 'video',
    })),
  ),
)

export const filmable = criteria.filter((c) => c.filmable)
export const findCriterion = (id) => criteria.find((c) => c.id === id)
export const findUnit = (id) => data.units.find((u) => u.id === id)
export const unitCriteria = (unitId, onlyFilmable = true) =>
  criteria.filter((c) => c.unitId === unitId && (!onlyFilmable || c.filmable))
export const knowledgeQuestions = data.knowledge_check?.questions || []

/** Instruction text for a criterion in the worker's language (pre-written, no AI call needed). */
export function instructionFor(criterion, lang) {
  return { show: t(criterion.prompt?.show, lang), why: t(criterion.prompt?.why, lang) }
}
