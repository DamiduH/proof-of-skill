// Pure helpers over the checklist JSON, shared by the web app, the API and eval/.
import type { Checklist, Criterion, Lang, Localized } from './types.ts'

/** Pick a localized string from { en, si, ta } with English fallback. */
export const t = (obj: Partial<Localized> | null | undefined, lang: Lang | string): string =>
  (obj && ((obj as Record<string, string | undefined>)[lang] || obj.en)) || ''

/** Flat list of every criterion, with unit and element context. */
export function flattenCriteria(data: Checklist): Criterion[] {
  return data.units.flatMap((u) =>
    u.elements.flatMap((e) =>
      e.criteria.map((c) => ({
        id: c.id,
        tradeId: data.trade.id,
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
export function instructionFor(criterion: Pick<Criterion, 'prompt'>, lang: Lang | string) {
  return { show: t(criterion.prompt?.show, lang), why: t(criterion.prompt?.why, lang) }
}
