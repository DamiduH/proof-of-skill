// Reading evidence back:
//   GET  /v1/clips/:clipDocId/playback   short-lived signed URL (the worker who owns it, or an assessor)
//   POST /v1/retake-message              assessor's rejection note in the worker's language (assessor only)
import { Hono } from 'hono'
import { z } from 'zod'
import { findCriterion, type PlaybackResponse, type RetakeMessageResponse } from '@pos/shared'
import type { AppEnv } from '../app.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'

const RetakeMessage = z.object({
  reason: z.string().trim().min(1).max(1000),
  criterionId: z.string().min(1),
  language: z.enum(['en', 'si', 'ta']),
})

export const clipRoutes = new Hono<AppEnv>()

clipRoutes.get('/clips/:clipDocId/playback', async (c) => {
  const { store, storage, config } = c.get('deps')
  const user = c.get('user')
  const clip = await store.getClip(c.req.param('clipDocId'))
  if (!clip || (clip.uid !== user.uid && !user.assessor)) throw new ApiFailure(404, 'clip_not_found', 'No such clip.')
  if (!clip.storagePath) throw new ApiFailure(404, 'no_video', 'This clip has no stored video.')
  const url = await storage.createPlaybackUrl(clip.storagePath, config.playbackTtlSeconds)
  return c.json<PlaybackResponse>({ url, expiresInSec: config.playbackTtlSeconds })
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
  // The assessor sees and can edit this before it is sent, so an English fallback is safe.
  return c.json<RetakeMessageResponse>(
    text && text !== body.reason ? { text, method: 'gemini' } : { text: body.reason, method: 'english-note' },
  )
})
