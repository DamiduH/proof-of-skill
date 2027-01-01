import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { geminiService, isRetryable, isTimeout } from '../src/services/gemini.ts'

const deadline = Object.assign(
  new Error('{"error":{"code":504,"message":"Deadline expired before operation could complete.","status":"DEADLINE_EXCEEDED"}}'),
  { status: 504 },
)

test('a Gemini 504 deadline counts as a timeout, not a retry', () => {
  assert.equal(isTimeout(deadline), true)
  assert.equal(isRetryable(deadline), false)
})

test('busy and quota errors are retried, bad keys are not', () => {
  assert.equal(isRetryable(new Error('503 UNAVAILABLE: The model is overloaded')), true)
  assert.equal(isRetryable(new Error('429 RESOURCE_EXHAUSTED')), true)
  assert.equal(isRetryable(new Error('400 API_KEY_INVALID')), false)
  assert.equal(isTimeout(new Error('400 API_KEY_INVALID')), false)
})

/** Answers Gemini's HTTP calls from `reply`, and records which model was asked with which settings. */
function fakeGemini(t: TestContext, reply: (model: string) => Response | 'hang') {
  const calls: { model: string; thinking: unknown }[] = []
  t.mock.method(console, 'info', () => {})
  t.mock.method(console, 'warn', () => {})
  t.mock.method(globalThis, 'fetch', async (url: unknown, init?: RequestInit) => {
    const model = /models\/([^:]+):/.exec(String(url))![1]!
    calls.push({ model, thinking: JSON.parse(String(init?.body)).generationConfig?.thinkingConfig })
    const answer = reply(model)
    if (answer !== 'hang') return answer
    return new Promise<Response>((_, reject) => init!.signal!.addEventListener('abort', () => reject(new DOMException('This operation was aborted', 'AbortError'))))
  })
  const service = geminiService({ apiKey: 'test', model: 'main', fallbackModel: 'lite', testTimeoutMs: 50, useSample: false })
  return { calls, service }
}
const says = (json: object) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] })
const voice = { bytes: new Uint8Array([1]), mimeType: 'audio/webm', question: 'Q', language: 'en' as const }

test('a spoken answer is written down by the main model with low thinking', async (t) => {
  const { calls, service } = fakeGemini(t, () => says({ transcript: ' switch it off ' }))
  assert.equal(await service.transcribe(voice), 'switch it off')
  assert.deepEqual(calls, [{ model: 'main', thinking: { thinkingLevel: 'LOW' } }])
})

test('when the main model hangs, the worker gets the fallback after one short try', async (t) => {
  const { calls, service } = fakeGemini(t, (model) => (model === 'main' ? 'hang' : says({ transcript: 'ok' })))
  // The SDK's own timer doesn't keep Node running, so hold the process open while it waits.
  const open = setTimeout(() => {}, 5000)
  t.after(() => clearTimeout(open))
  assert.equal(await service.transcribe(voice), 'ok')
  assert.deepEqual(calls.map((c) => c.model), ['main', 'lite'])
})

test('a busy main model is not retried while an answer is being marked', async (t) => {
  const { calls, service } = fakeGemini(t, (model) =>
    model === 'main' ? Response.json({ error: { code: 503, message: 'overloaded', status: 'UNAVAILABLE' } }, { status: 503 }) : says({ points: [] }))
  assert.deepEqual(await service.markAnswer({ question: 'Q', points: ['p'], transcript: 'a' }), { points: [] })
  assert.deepEqual(calls.map((c) => c.model), ['main', 'lite'])
})
