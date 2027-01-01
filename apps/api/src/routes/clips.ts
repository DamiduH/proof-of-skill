// Reading evidence back:
//   GET  /v1/clips/:clipDocId/playback   short-lived signed URL (the worker who owns it, or an assessor)
//   POST /v1/retake-message              assessor's rejection note in the worker's language (assessor only)
//   POST /v1/translate                   the AI's notes on a clip in the assessor's language (assessor only)
//   GET  /v1/speak?c=&lang=              a task's instructions read aloud (Gemini TTS)
import { Hono } from 'hono'
import { z } from 'zod'
import {
  findCriterion,
  instructionFor,
  MAX_NOTE_LENGTH,
  MAX_NOTES,
  type PlaybackResponse,
  type RetakeMessageResponse,
  type TranslateResponse,
} from '@pos/shared'
import type { AppEnv } from '../app.ts'
import { openFile } from '../lib/access-log.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'

const RetakeMessage = z.object({
  reason: z.string().trim().min(1).max(1000),
  criterionId: z.string().min(1),
  language: z.enum(['en', 'si', 'ta']),
})

const Translate = z.object({
  texts: z.array(z.string().trim().min(1).max(MAX_NOTE_LENGTH)).min(1).max(MAX_NOTES),
  language: z.enum(['en', 'si', 'ta']),
})

export const clipRoutes = new Hono<AppEnv>()

clipRoutes.get('/clips/:clipDocId/playback', async (c) => {
  const { store } = c.get('deps')
  const user = c.get('user')
  const clip = await store.getClip(c.req.param('clipDocId'))
  if (!clip || (clip.uid !== user.uid && !user.assessor)) throw new ApiFailure(404, 'clip_not_found', 'No such clip.')
  if (!clip.storagePath) throw new ApiFailure(404, 'no_video', 'This clip has no stored video.')
  return c.json<PlaybackResponse>(
    await openFile(c.get('deps'), user, 'assessor', { uid: clip.uid, item: 'clip', ref: c.req.param('clipDocId'), bucket: 'clips', path: clip.storagePath }),
  )
})

clipRoutes.post('/retake-message', async (c) => {
  const { gemini } = c.get('deps')
  if (!c.get('user').assessor) throw new ApiFailure(403, 'assessor_only', 'Only assessors can send re-take requests.')
  const body = await readBody(c.req, RetakeMessage)
  const criterion = findCriterion(body.criterionId)
  if (!criterion) throw new ApiFailure(400, 'unknown_criterion', `Unknown criterion ${body.criterionId}.`)
  let text: string | null = null
  try {
    text = await gemini.retakeMessage({ reason: body.reason, criterion, language: body.language })
  } catch (err) {
    console.error('retake message failed', err)
  }
  // The assessor sees and can edit this before it is sent, so falling back to their own words is safe.
  return c.json<RetakeMessageResponse>(
    text && text !== body.reason ? { text, method: 'gemini' } : { text: body.reason, method: 'english-note' },
  )
})

clipRoutes.post('/translate', async (c) => {
  const { gemini } = c.get('deps')
  if (!c.get('user').assessor) throw new ApiFailure(403, 'assessor_only', 'Only assessors can translate the AI’s notes.')
  const body = await readBody(c.req, Translate)
  let texts: string[] | null = null
  try {
    texts = await gemini.translateNotes(body)
  } catch (err) {
    console.error('translating notes failed', err)
  }
  if (!texts) throw new ApiFailure(503, 'translate_failed', 'The notes could not be translated right now.')
  return c.json<TranslateResponse>({ texts })
})

// GET /v1/speak?c=<criterionId>&lang=si: the task's "show" and "why" lines read aloud by Gemini TTS,
// for workers who read slowly. Only checklist text is spoken, so the set of clips is small and
// each is made once and kept in memory.
const Speak = z.object({ c: z.string().min(1).max(64), lang: z.enum(['en', 'si', 'ta']) })
const spoken = new Map<string, Promise<{ audio: Uint8Array; mimeType: string } | null>>()

clipRoutes.get('/speak', async (c) => {
  const { gemini } = c.get('deps')
  const q = Speak.safeParse(c.req.query())
  if (!q.success) throw new ApiFailure(400, 'bad_request', 'Give c (criterion id) and lang (en, si or ta).')
  const criterion = findCriterion(q.data.c)
  if (!criterion) throw new ApiFailure(400, 'unknown_criterion', `Unknown criterion ${q.data.c}.`)
  const { show, why } = instructionFor(criterion, q.data.lang)
  const text = [show, why].filter(Boolean).join(' ')
  const key = `${criterion.id}:${q.data.lang}`
  let job = spoken.get(key)
  if (!job) {
    job = gemini.speak(text)
    spoken.set(key, job)
  }
  let result
  try {
    result = await job
  } catch (err) {
    spoken.delete(key)
    console.error('speak failed', err)
    throw new ApiFailure(503, 'speech_unavailable', 'Reading aloud is busy right now. Please try again.')
  }
  if (!result) {
    spoken.delete(key)
    throw new ApiFailure(503, 'speech_unavailable', 'Reading aloud is not available on this server.')
  }
  return c.body(result.audio as never, 200, { 'Content-Type': result.mimeType, 'Cache-Control': 'private, max-age=86400' })
})
