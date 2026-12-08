// Pure helpers over the checklist JSON. No JSON import here, so Node scripts
// (eval/run.mjs) can use the same logic as the app.

// Pick a localized string from { en, si, ta } with English fallback.
export const t = (obj, lang) => (obj && (obj[lang] || obj.en)) || ''

/** Flat list of every criterion, with unit and element context. */
export function flattenCriteria(data) {
  return data.units.flatMap((u) =>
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
}

/** Instruction text for a criterion in the worker's language (pre-written, no AI call needed). */
export function instructionFor(criterion, lang) {
  return { show: t(criterion.prompt?.show, lang), why: t(criterion.prompt?.why, lang) }
}
