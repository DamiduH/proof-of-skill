// Roar AI (an OpenAI-compatible gateway), asked only after Google has refused or timed out. Off without a key.
// It takes the same request we send Google and turns it into a chat completion, so prompts and schemas stay in one place.

type Part = { text?: string; inlineData?: { mimeType: string; data: string } }
export interface GoogleRequest {
  contents: unknown
  config?: { temperature?: number; responseJsonSchema?: object; thinkingConfig?: { thinkingLevel?: string } }
}
export interface RoarOptions {
  apiKey: string
  /** Ends in /v1. */
  baseUrl: string
  model: string
}

function toContent(part: Part) {
  if (!part.inlineData) return { type: 'text', text: part.text ?? '' }
  const { mimeType, data } = part.inlineData
  // Roar AI takes video and voice as an image_url. It ignores video_url and input_audio without an error (tested 1 Jan 2027).
  return { type: 'image_url', image_url: { url: `data:${mimeType};base64,${data}` } }
}

export function toChatCompletion(model: string, { contents, config = {} }: GoogleRequest) {
  const content = typeof contents === 'string' ? contents : (contents as { parts: Part[] }[]).flatMap((c) => c.parts.map(toContent))
  return {
    model,
    messages: [{ role: 'user', content }],
    ...(config.temperature != null ? { temperature: config.temperature } : {}),
    ...(config.responseJsonSchema
      ? { response_format: { type: 'json_schema', json_schema: { name: 'reply', schema: config.responseJsonSchema } } }
      : {}),
    ...(config.thinkingConfig?.thinkingLevel ? { reasoning_effort: config.thinkingConfig.thinkingLevel.toLowerCase() } : {}),
  }
}

/** One try. Throws on any problem, an empty reply included; the error never carries the prompt or the key. */
export async function askRoar({ apiKey, baseUrl, model }: RoarOptions, request: GoogleRequest, timeoutMs: number): Promise<{ text: string }> {
  const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify(toChatCompletion(model, request)),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) throw new Error(`Roar AI ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] }
  const text = body.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new Error('Roar AI sent an empty reply')
  return { text }
}
