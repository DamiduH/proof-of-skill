// The exact Gemini request for one clip, shared by the API and eval/run.mjs so the
// scores from the test set hold for the app. The video part goes BEFORE the text,
// as Google recommends for video prompts.
import { analysisJsonSchema } from './analysis-schema.ts'

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'

export function clipAnalysisRequest({
  model = DEFAULT_GEMINI_MODEL,
  mimeType,
  base64,
  prompt,
  temperature = 0.2,
}: {
  model?: string
  mimeType: string
  base64: string
  prompt: string
  temperature?: number
}) {
  return {
    model,
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: base64 } }, { text: prompt }] }],
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: analysisJsonSchema,
      temperature,
    },
  }
}
