import { getGenerativeModel } from 'firebase/ai'
import { ai, GEMINI_MODEL } from './firebase'
import { blobToBase64, baseMime, MAX_INLINE_BYTES } from './recorder'
import { clipAnalysisPrompt, clipPromptArgs, retakeMessagePrompt, PROMPT_VERSION, LANGUAGE_NAMES } from './prompts'
import { checklist, criteria } from './checklist'
import { analysisJsonSchema } from './analysis-schema'
import { normaliseAnalysis } from './analysis'
import sample from '../data/sample-analysis.json'

export { LANGUAGE_NAMES }
export const USE_SAMPLE = import.meta.env.VITE_USE_SAMPLE_ANALYSIS === 'true'

// Output format v1.0 is frozen: see src/lib/analysis-schema.js.
const analysisModel = () =>
  getGenerativeModel(ai, {
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: analysisJsonSchema, temperature: 0.2 },
  })

/**
 * One Gemini call per clip: quality check + mapping to the unit's criteria with timestamps.
 * The clip goes inline (the Developer API does not read Supabase/HTTPS URLs), before the text,
 * as Google recommends for video prompts. eval/run.mjs builds the exact same request.
 */
export async function analyzeClip({ blob, mimeType, spokenCode, criterion, profile, durationSec }) {
  const args = clipPromptArgs({ checklist, criteria, criterion, spokenCode, language: profile?.language })
  const norm = (raw) =>
    normaliseAnalysis(raw, { spokenCode, criterionIds: args.criteria.map((c) => c.id), durationSec })

  if (USE_SAMPLE) {
    await new Promise((r) => setTimeout(r, 1200))
    const matches = [{ ...sample.matches[0], criterion_id: criterion.id }, ...sample.matches.slice(1)]
    const quality = { ...sample.quality, spoken_code_heard: spokenCode }
    return { ...norm({ ...sample, matches, quality }), _sample: true, _prompt: PROMPT_VERSION }
  }
  if (blob.size > MAX_INLINE_BYTES) throw new Error('Clip is too large to check. Record a shorter take.')

  const data = await blobToBase64(blob)
  const result = await analysisModel().generateContent([
    { inlineData: { mimeType: baseMime(mimeType), data } },
    { text: clipAnalysisPrompt(args) },
  ])
  return { ...norm(JSON.parse(result.response.text())), _prompt: PROMPT_VERSION, _model: GEMINI_MODEL }
}

/** Rejection loop: turn the assessor's English reason into a re-take request in the worker's language. */
export async function retakeMessage({ reason, criterion, language }) {
  if (USE_SAMPLE || language === 'en') return reason
  try {
    const model = getGenerativeModel(ai, { model: GEMINI_MODEL, generationConfig: { temperature: 0.3 } })
    const r = await model.generateContent(
      retakeMessagePrompt({ reason, criterionText: criterion.text, languageName: LANGUAGE_NAMES[language] }),
    )
    return r.response.text().trim() || reason
  } catch {
    return reason
  }
}

/**
 * Worker message for a rejection. Quick reasons have pre-written si/ta text, so they
 * need no AI call. Only a free-text note goes through Gemini; if that fails, the
 * note is kept in English after the pre-written text. The assessor sees and can edit
 * the result before it is sent.
 */
export async function composeRetake({ codes, note, criterion, language, reasons }) {
  const lang = language || 'en'
  const picked = codes.map((c) => reasons.find((r) => r.code === c)).filter(Boolean)
  const canned = picked.map((r) => r[lang] || r.en).join(' ')
  const extra = note?.trim()
  if (!extra) return { text: canned, method: 'pre-written' }
  if (lang === 'en') return { text: [canned, extra].filter(Boolean).join(' '), method: 'pre-written' }
  const translated = await retakeMessage({ reason: extra, criterion, language: lang })
  const ok = translated && translated !== extra
  return { text: [canned, translated].filter(Boolean).join(' '), method: ok ? 'gemini' : 'english-note' }
}
