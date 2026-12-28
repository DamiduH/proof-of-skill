// Gemini Developer API with the server's own key (Google AI Studio, free tier).
// The request comes from @pos/shared, the same builder eval/run.mjs scores.
import { GoogleGenAI } from '@google/genai'
import {
  checklist,
  clipAnalysisPrompt,
  clipAnalysisRequest,
  clipPromptArgs,
  criteria,
  LANGUAGE_NAMES,
  languageOf,
  normaliseAnalysis,
  PROMPT_VERSION,
  readTranslatedNotes,
  retakeMessagePrompt,
  sampleAnalysis,
  translatedNotesSchema,
  translateNotesPrompt,
} from '@pos/shared'
import { markPrompt, markSchema, transcribePrompt, transcriptSchema } from '@pos/shared/knowledge'
import type { TestMarker } from '../ports-rpl.ts'
import type { GeminiService } from '../ports.ts'

const RETRYABLE = /429|RESOURCE_EXHAUSTED|500|INTERNAL|503|UNAVAILABLE|overloaded/i
// A busy model can also just run out the clock (504 DEADLINE_EXCEEDED after ~2.5 min, seen live 18 Dec).
// Retrying the same model would keep the worker waiting minutes more, so go straight to the fallback.
const TIMED_OUT = /504|DEADLINE_EXCEEDED|timed? ?out|aborted/i
const errText = (err: unknown) => String((err as Error)?.message || err)
export const isRetryable = (err: unknown) => !isTimeout(err) && RETRYABLE.test(errText(err))
export const isTimeout = (err: unknown) => TIMED_OUT.test(errText(err)) || (err as { status?: number })?.status === 504
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i >= attempts || !isRetryable(err)) throw err
      await sleep(1500 * 2 ** (i - 1))
    }
  }
}

export function geminiService({
  apiKey,
  model,
  fallbackModel = '',
  ttsModel = 'gemini-3.8-flash-lite-tts',
  useSample,
}: {
  apiKey: string
  model: string
  fallbackModel?: string
  ttsModel?: string
  useSample: boolean
}): GeminiService & TestMarker {
  const client = useSample ? null : new GoogleGenAI({ apiKey, httpOptions: { timeout: 150_000 } })
  // TTS models and speechConfig exist only on v1beta; this SDK version calls v1 by default.
  const ttsClient = useSample ? null : new GoogleGenAI({ apiKey, httpOptions: { timeout: 60_000, apiVersion: 'v1beta' } })

  // Free-tier Flash often answers 503 "high demand" for a minute or two, or times out. After the main
  // model's retries (none for a timeout), try the fallback model so the worker isn't sent back to re-record.
  async function generate<R extends { model: string }>(request: R) {
    try {
      return { res: await withRetry(() => client!.models.generateContent(request as never)), used: request.model }
    } catch (err) {
      if (!fallbackModel || fallbackModel === request.model || !(isRetryable(err) || isTimeout(err))) throw err
      console.warn(`gemini ${request.model} ${isTimeout(err) ? 'timed out' : 'busy'}, falling back to ${fallbackModel}`)
      const res = await withRetry(() => client!.models.generateContent({ ...request, model: fallbackModel } as never), 2)
      return { res, used: fallbackModel }
    }
  }

  return {
    async analyzeClip({ bytes, mimeType, spokenCode, criterion, language, durationSec }) {
      const args = clipPromptArgs({ checklist, criteria, criterion, spokenCode, language })
      const norm = (raw: unknown) =>
        normaliseAnalysis(raw, { spokenCode, criterionIds: args.criteria.map((c) => c.id), durationSec })

      if (!client) {
        const sample = structuredClone(sampleAnalysis) as Record<string, unknown> & { matches: object[]; quality: object }
        const matches = [{ ...sample.matches[0], criterion_id: criterion.id }, ...sample.matches.slice(1)]
        const quality = { ...sample.quality, spoken_code_heard: spokenCode }
        return { ...norm({ ...sample, matches, quality }), _sample: true, _prompt: PROMPT_VERSION }
      }

      const request = clipAnalysisRequest({
        model,
        mimeType,
        base64: Buffer.from(bytes).toString('base64'),
        prompt: clipAnalysisPrompt(args),
      })
      const { res, used } = await generate(request)
      return { ...norm(JSON.parse(res.text || '{}')), _prompt: PROMPT_VERSION, _model: used }
    },

    async retakeMessage({ reason, criterion, language }) {
      if (!client || languageOf(reason) === language) return null
      const { res } = await generate({
        model,
        contents: retakeMessagePrompt({ reason, criterionText: criterion.text, languageName: LANGUAGE_NAMES[language] }),
        config: { temperature: 0.3 },
      })
      return res.text?.trim() || null
    },

    async translateNotes({ texts, language }) {
      if (!client) return null
      const { res } = await generate({
        model,
        contents: translateNotesPrompt({ texts, languageName: LANGUAGE_NAMES[language] }),
        config: { responseMimeType: 'application/json', responseJsonSchema: translatedNotesSchema, temperature: 0 },
      })
      return readTranslatedNotes(JSON.parse(res.text || '{}'), texts.length)
    },

    // Knowledge test. Only the question, the marking points and the voice or its text go to Gemini:
    // no name, NIC, document or camera video.
    async transcribe({ bytes, mimeType, question, language }) {
      if (!client) return 'Sample answer: Gemini is off on this server.'
      const { res } = await generate({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              // iPhones record audio/mp4; Gemini's name for the same file is audio/m4a.
              { inlineData: { mimeType: mimeType === 'audio/mp4' ? 'audio/m4a' : mimeType, data: Buffer.from(bytes).toString('base64') } },
              { text: transcribePrompt({ question, language }) },
            ],
          },
        ],
        config: { responseMimeType: 'application/json', responseJsonSchema: transcriptSchema, temperature: 0 },
      })
      const { transcript } = JSON.parse(res.text || '{}') as { transcript?: unknown }
      return typeof transcript === 'string' ? transcript.trim() : ''
    },

    async markAnswer({ question, points, transcript }) {
      if (!client) return { points: [{ number: 1, covered: true, quote: transcript }] }
      const { res } = await generate({
        model,
        contents: markPrompt({ question, points, transcript }),
        config: { responseMimeType: 'application/json', responseJsonSchema: markSchema, temperature: 0 },
      })
      return JSON.parse(res.text || '{}')
    },

    // Gemini TTS reads any prompt words aloud, so send the instruction text alone.
    async speak(text) {
      if (!ttsClient) return null
      const res = await withRetry(() =>
        ttsClient.models.generateContent({
          model: ttsModel,
          contents: [{ role: 'user', parts: [{ text }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
        } as never),
      )
      const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
      if (!part?.inlineData?.data) return null
      return { audio: Buffer.from(part.inlineData.data, 'base64'), mimeType: part.inlineData.mimeType || 'audio/wav' }
    },
  }
}
