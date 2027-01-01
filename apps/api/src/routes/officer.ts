// The TVEC officer's screen: check documents by eye, look over the knowledge test, decide.
// Officers only (claim tvec_officer). Assessors check the test's answers first, on their own page (routes/tests.ts). Nothing here calls Gemini.
//   GET  /v1/officer/applications                                     everyone who joined, newest first
//   GET  /v1/officer/applications/:uid                                details, documents and the test that counts
//   GET  /v1/officer/applications/:uid/documents/:type/view           short-lived URL for a document photo
//   POST /v1/officer/applications/:uid/documents/:type/decision       accept it, or ask for it again
//   POST /v1/officer/applications/:uid/face/upload-url                one-time URL for the face cropped from the NIC
//   POST /v1/officer/applications/:uid/face/confirm                   check the crop and keep it for the final
//   GET  /v1/officer/applications/:uid/test/:attemptId/recording      short-lived URL for the camera recording
//   GET  /v1/officer/applications/:uid/test/:attemptId/answers/:n     short-lived URL for a spoken answer
//   POST /v1/officer/applications/:uid/test/:attemptId/decision       approve it once an assessor has checked it, or ask for the test again
import { Hono, type Context } from 'hono'
import { z } from 'zod'
import {
  DOCUMENT_REASONS,
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  OPTIONAL_DOCUMENTS,
  reasonsFor,
  TEST_REASONS,
  type AccessItem,
  type DocumentReason,
  type DocumentType,
  type OfficerApplication,
  type OfficerListItem,
  type OfficerTest,
  type PlaybackResponse,
  type TestReason,
} from '@pos/shared'
import type { AppEnv } from '../app.ts'
import { openFile, recordAccess } from '../lib/access-log.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'
import { checkedAnswers, hasAudio, totals } from '../lib/test-marks.ts'
import type { Application, KnowledgeAttempt } from '../ports-rpl.ts'
import type { Deps } from '../ports.ts'
import { applicationView, isPlainJpeg, withoutReviewer } from './application.ts'
import { countedTest } from './knowledge.ts'

const DocumentDecision = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('accepted'), uploadedAt: z.string().max(40), updatedAt: z.string().max(40) }),
  z.object({ decision: z.literal('again'), uploadedAt: z.string().max(40), updatedAt: z.string().max(40), reason: z.enum(Object.keys(DOCUMENT_REASONS) as [DocumentReason, ...DocumentReason[]]) }),
])
const TestDecision = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approved'), checkedAt: z.string().max(40) }),
  z.object({ decision: z.literal('again'), reason: z.enum(Object.keys(TEST_REASONS) as [TestReason, ...TestReason[]]) }),
])
/** Each row also reads that worker's tests, so keep the list to what one officer can work through. */
const LIST_LIMIT = 100

export const officerRoutes = new Hono<AppEnv>()

officerRoutes.use('*', async (c, next) => {
  if (!c.get('user').officer) throw new ApiFailure(403, 'officer_only', 'Only TVEC officers can open this.')
  await next()
  c.header('Cache-Control', 'private, no-store')
})

officerRoutes.get('/applications', async (c) => {
  const deps = c.get('deps')
  const rows = await Promise.all(
    (await deps.rpl.listApplications(LIST_LIMIT)).map(async (a): Promise<OfficerListItem> => {
      const test = await countedTest(deps, a.uid, a.trade)
      const asked = a.route.documents
      return {
        uid: a.uid,
        fullName: a.fullName,
        trade: a.trade,
        district: a.district,
        level: a.route.level,
        documentsWaiting: asked.filter((d) => a.documents[d] && !a.documents[d].review).length,
        documentsMissing: asked.filter((d) => a.documents[d]?.review?.decision === 'again' || (!a.documents[d] && !OPTIONAL_DOCUMENTS.includes(d))).length,
        test: !test ? 'none' : (test.review?.decision ?? (test.check ? 'waiting' : 'assessor')),
        updatedAt: a.updatedAt,
      }
    }),
  )
  return c.json({ applications: rows })
})

officerRoutes.get('/applications/:uid', async (c) => {
  const a = await find(c.get('deps'), c.req.param('uid'))
  await recordAccess(c.get('deps'), c.get('user'), 'officer', { uid: a.uid, item: 'details', ref: 'application' })
  return c.json<OfficerApplication>(view(a, await countedTest(c.get('deps'), a.uid, a.trade)))
})

officerRoutes.get('/applications/:uid/documents/:type/view', async (c) => {
  const a = await find(c.get('deps'), c.req.param('uid'))
  const type = documentType(c.req.param('type'))
  return c.json(await viewUrl(c, { uid: a.uid, item: 'document', ref: type }, a.documents[type]?.path))
})

officerRoutes.post('/applications/:uid/documents/:type/decision', async (c) => {
  const { rpl, now } = c.get('deps')
  const by = c.get('user').uid
  const uid = notOwn(c.req.param('uid'), by)
  const type = documentType(c.req.param('type'))
  const body = await readBody(c.req, DocumentDecision)
  if (body.decision === 'again' && !reasonsFor(type).includes(body.reason)) throw new ApiFailure(400, 'bad_reason', 'This reason does not fit this document.')
  const saved = await rpl.changeApplication(uid, (current) => {
    const doc = found(current).documents[type]
    if (!doc) throw new ApiFailure(404, 'no_file', 'This document has not been added.')
    // The worker may have sent a new photo, or changed their details, while the officer was looking.
    if (doc.uploadedAt !== body.uploadedAt) throw new ApiFailure(409, 'photo_replaced', 'The worker has sent a newer photo. Reload to see it.')
    if (current!.updatedAt !== body.updatedAt) throw new ApiFailure(409, 'details_changed', 'The worker has changed their details. Reload to see them.')
    const at = now().toISOString()
    const review = body.decision === 'accepted' ? { decision: body.decision, at, by } : { decision: body.decision, reason: body.reason, at, by }
    return { ...current!, documents: { ...current!.documents, [type]: { ...doc, review } } }
  })
  return c.json<OfficerApplication>(view(saved, await countedTest(c.get('deps'), uid, saved.trade)))
})

// The final's assessors compare the live video with this crop, so they never see the NIC itself.
officerRoutes.post('/applications/:uid/face/upload-url', async (c) => {
  const { rpl, privateFiles, newId } = c.get('deps')
  const uid = notOwn(c.req.param('uid'), c.get('user').uid)
  const { sizeBytes } = await readBody(c.req, z.object({ sizeBytes: z.number().int().positive() }))
  if (sizeBytes > MAX_DOCUMENT_BYTES) throw new ApiFailure(413, 'too_large', 'This photo is too large.')
  const path = `faces/${uid}/${newId()}.jpg`
  await rpl.changeApplication(uid, (current) => {
    const nic = found(current).documents.nic
    if (nic?.review?.decision !== 'accepted') throw new ApiFailure(409, 'accept_nic_first', 'Accept the National Identity Card first.')
    return { ...current!, pendingFace: { path, nicUploadedAt: nic.uploadedAt } }
  })
  return c.json({ uploadUrl: await privateFiles.createUploadUrl(path) })
})

officerRoutes.post('/applications/:uid/face/confirm', async (c) => {
  const { rpl, privateFiles, now } = c.get('deps')
  const by = c.get('user').uid
  const uid = notOwn(c.req.param('uid'), by)
  const pending = (await find(c.get('deps'), uid)).pendingFace
  const bytes = pending ? await privateFiles.download(pending.path) : null
  if (!pending || !bytes) throw new ApiFailure(409, 'not_uploaded', 'The photo has not arrived yet. Please try again.')
  if (!isPlainJpeg(bytes)) {
    await privateFiles.remove(pending.path)
    throw new ApiFailure(415, 'unsupported_type', 'This is not a photo we can keep.')
  }
  let old: string | undefined
  const saved = await rpl.changeApplication(uid, (current) => {
    const { pendingFace, face, ...rest } = found(current)
    if (pendingFace?.path !== pending.path || rest.documents.nic?.uploadedAt !== pending.nicUploadedAt) {
      throw new ApiFailure(409, 'photo_replaced', 'The worker has sent a newer photo. Reload to see it.')
    }
    old = face?.path
    return { ...rest, face: { path: pending.path, at: now().toISOString(), by } }
  })
  if (old) await privateFiles.remove(old).catch((err) => console.error('old face photo not deleted', err))
  return c.json<OfficerApplication>(view(saved, await countedTest(c.get('deps'), uid, saved.trade)))
})

officerRoutes.get('/applications/:uid/test/:attemptId/recording', async (c) => {
  const { application, test } = await findTest(c.get('deps'), c.req.param('uid'), c.req.param('attemptId'))
  return c.json(await viewUrl(c, { uid: application.uid, item: 'test-video', ref: test.id }, test.recordingPath))
})

officerRoutes.get('/applications/:uid/test/:attemptId/answers/:n', async (c) => {
  const { application, test } = await findTest(c.get('deps'), c.req.param('uid'), c.req.param('attemptId'))
  const n = Number(c.req.param('n'))
  return c.json(await viewUrl(c, { uid: application.uid, item: 'answer', ref: `${test.id}/${n + 1}` }, hasAudio(test, n) ? test.answers[n]!.audioPath : null))
})

officerRoutes.post('/applications/:uid/test/:attemptId/decision', async (c) => {
  const { rpl, now } = c.get('deps')
  const by = c.get('user').uid
  const uid = notOwn(c.req.param('uid'), by)
  const body = await readBody(c.req, TestDecision)
  const { application, test } = await findTest(c.get('deps'), uid, c.req.param('attemptId'))
  const at = now().toISOString()
  const saved = await rpl.changeAttempt(test.id, (current) => {
    // The worker may have deleted their data meanwhile. Don't write any of it back.
    if (!current) throw new ApiFailure(404, 'test_not_found', 'No such test.')
    if (body.decision === 'approved') {
      if (!current.check) throw new ApiFailure(409, 'assessor_first', 'An assessor has to check the answers before you approve this test.')
      if (current.check.at !== body.checkedAt) throw new ApiFailure(409, 'marks_changed', 'An assessor has changed the marks. Reload to see them.')
    }
    return { ...current, review: body.decision === 'approved' ? { decision: body.decision, at, by } : { decision: body.decision, reason: body.reason, at, by } }
  })
  return c.json<OfficerApplication>(view(application, saved))
})

const found = (a: Application | null): Application => {
  if (!a) throw new ApiFailure(404, 'application_not_found', 'No such application.')
  return a
}
const find = async ({ rpl }: Deps, uid: string) => found(await rpl.getApplication(uid))

/** Only the test that counts can be opened or decided, so an old one can't be approved by mistake. */
async function findTest(deps: Deps, uid: string, attemptId: string) {
  const application = await find(deps, uid)
  const test = await countedTest(deps, uid, application.trade)
  if (test?.id !== attemptId) throw new ApiFailure(409, 'newer_test', 'The worker has taken a newer test. Reload to see it.')
  return { application, test }
}

function notOwn(uid: string, officer: string): string {
  if (uid === officer) throw new ApiFailure(403, 'own_application', 'You can’t decide on your own application.')
  return uid
}

function documentType(value: string): DocumentType {
  const type = DOCUMENT_TYPES.find((d) => d === value)
  if (!type) throw new ApiFailure(404, 'unknown_document', 'No such document type.')
  return type
}

async function viewUrl(c: Context<AppEnv>, opened: { uid: string; item: AccessItem; ref: string }, path: string | null | undefined): Promise<PlaybackResponse> {
  if (!path) throw new ApiFailure(404, 'no_file', 'There is no file to show.')
  return openFile(c.get('deps'), c.get('user'), 'officer', { ...opened, bucket: 'private', path })
}

const view = (a: Application, test: KnowledgeAttempt | null): OfficerApplication => ({
  uid: a.uid,
  updatedAt: a.updatedAt,
  faceAt: a.face?.at ?? null,
  application: applicationView(a).application!,
  test: test && testView(test),
})

function testView(a: KnowledgeAttempt): OfficerTest {
  const answers = checkedAnswers(a)
  return {
    attemptId: a.id,
    startedAt: a.startedAt,
    finishedAt: a.finishedAt!,
    spokenCode: a.spokenCode,
    hasRecording: Boolean(a.recordingPath),
    recordingsDeleted: Boolean(a.recordingsDeletedAt),
    ...totals(answers),
    flags: a.flags,
    checkedAt: a.check?.at ?? null,
    review: a.review ? withoutReviewer(a.review) : null,
    answers,
  }
}
