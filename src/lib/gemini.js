import { getGenerativeModel, Schema } from 'firebase/ai'
import { ai, GEMINI_MODEL } from './firebase'
import { blobToBase64, baseMime, MAX_INLINE_BYTES } from './recorder'
import { clipAnalysisPrompt, retakeMessagePrompt, PROMPT_VERSION } from './prompts'
import { checklist, t, unitCriteria, instructionFor } from './checklist'
import sample from '../data/sample-analysis.json'

export const USE_SAMPLE = import.meta.env.VITE_USE_SAMPLE_ANALYSIS === 'true'

const timeRange = { start: Schema.string({ description: 'mm:ss' }), end: Schema.string({ description: 'mm:ss' }) }

// DRAFT: freezes Wed noon. Keep src/data/sample-analysis.json in the same shape.
export const analysisSchema = Schema.object({
  properties: {
    quality: Schema.object({
      properties: {
        lighting: Schema.enumString({ enum: ['ok', 'poor'] }),
        work_visible: Schema.boolean(),
        audio_clear: Schema.boolean(),
        spoken_code_heard: Schema.string({ nullable: true }),
        spoken_code_match: Schema.boolean(),
        usable: Schema.boolean(),
        issues: Schema.array({ items: Schema.string() }),
      },
    }),
    matches: Schema.array({
      items: Schema.object({
        properties: {
          criterion_id: Schema.string(),
          strength: Schema.enumString({ enum: ['strong', 'partial'] }),
          confidence: Schema.number(),
          ...timeRange,
          evidence: Schema.string(),
        },
      }),
    }),
    why_explanation: Schema.object({
      properties: { present: Schema.boolean(), ...timeRange, summary: Schema.string() },
      optionalProperties: ['start', 'end', 'summary'],
    }),
    retake_advice: Schema.string(),
    next_tip: Schema.string(),
    summary: Schema.string(),
  },
})

const analysisModel = () =>
  getGenerativeModel(ai, {
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: 'application/json', responseSchema: analysisSchema, temperature: 0.2 },
  })

/**
 * One Gemini call per clip: quality check + mapping to the unit's criteria with timestamps.
 * The clip goes inline (the Developer API does not read Supabase/HTTPS URLs).
 */
export async function analyzeClip({ blob, mimeType, spokenCode, criterion, profile }) {
  if (USE_SAMPLE) {
    await new Promise((r) => setTimeout(r, 1200))
    const matches = [{ ...sample.matches[0], criterion_id: criterion.id }, ...sample.matches.slice(1)]
    return { ...sample, matches, quality: { ...sample.quality, spoken_code_heard: spokenCode }, _sample: true, _prompt: PROMPT_VERSION }
  }
  if (blob.size > MAX_INLINE_BYTES) throw new Error('Clip is too large to check. Record a shorter take.')

  const { show, why } = instructionFor(criterion, 'en')
  const prompt = clipAnalysisPrompt({
    tradeName: t(checklist.trade.name, 'en'),
    level: checklist.trade.nvq_level,
    show,
    why,
    spokenCode,
    criteria: unitCriteria(criterion.unitId),
    languageName: LANGUAGE_NAMES[profile.language] || 'English',
  })
  const data = await blobToBase64(blob)
  const result = await analysisModel().generateContent([
    { text: prompt },
    { inlineData: { mimeType: baseMime(mimeType), data } },
  ])
  const json = JSON.parse(result.response.text())
  return { ...json, schema_version: '0.1-draft', _prompt: PROMPT_VERSION, _model: GEMINI_MODEL }
}

export const LANGUAGE_NAMES = { si: 'Sinhala', ta: 'Tamil', en: 'English' }

/** Rejection loop: turn the assessor's English reason into a re-take request in the worker's language. */
export async function retakeMessage({ reason, criterion, language }) {
  if (USE_SAMPLE || language === 'en') return reason
  try {
    const model = getGenerativeModel(ai, { model: GEMINI_MODEL, generationConfig: { temperature: 0.3 } })
    const r = await model.generateContent(
      retakeMessagePrompt({ reason, criterionText: criterion.text, languageName: LANGUAGE_NAMES[language] }),
    )
    return r.response.text().trim()
  } catch {
    return reason
  }
}
