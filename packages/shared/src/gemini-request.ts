// The exact Gemini request for one clip, shared by the API and eval/run.mjs so the
// scores from the test set hold for the app. The video part goes BEFORE the text,
// as Google recommends for video prompts.
import { analysisJsonSchema } from './analysis-schema.ts'

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'

export function clipAnalysisRequest({
  model = DEFAULT_GEMINI_MODEL,
  mimeType,
  base64,
  fileUri,
  startSec,
  endSec,
  prompt,
  temperature = 0.2,
}: {
  model?: string
  mimeType?: string
  base64?: string
  /** Eval only: a public YouTube URL instead of inline bytes, optionally trimmed. */
  fileUri?: string
  startSec?: number
  endSec?: number
  prompt: string
  temperature?: number
}) {
  const video = fileUri
    ? {
        fileData: { fileUri },
        ...(startSec != null || endSec != null
          ? {
              videoMetadata: {
                ...(startSec != null ? { startOffset: `${startSec}s` } : {}),
                ...(endSec != null ? { endOffset: `${endSec}s` } : {}),
              },
            }
          : {}),
      }
    : { inlineData: { mimeType: mimeType as string, data: base64 as string } }
  return {
    model,
    contents: [{ role: 'user', parts: [video, { text: prompt }] }],
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: analysisJsonSchema,
      temperature,
    },
  }
}
