// Assessors check the knowledge test: they hear each answer and correct the AI's marks. An officer then
// makes the final decision (routes/officer.ts). Assessors get no document, camera recording or flags here.
//   GET  /v1/tests                            the test that counts for each worker, unchecked ones first
//   GET  /v1/tests/:uid                       one test, with every marking point
//   GET  /v1/tests/:uid/:attemptId/answers/:n short-lived URL for a spoken answer
//   POST /v1/tests/:uid/:attemptId/check      the assessor's marking of every answer
import { Hono } from 'hono'
import { z } from 'zod'
import type { AssessorTest, AssessorTestItem, PlaybackResponse } from '@pos/shared'
import { findQuestion } from '@pos/shared/knowledge'
import type { AppEnv } from '../app.ts'
import { openFile } from '../lib/access-log.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'
import { checkedAnswers, hasAudio, totals } from '../lib/test-marks.ts'
import type { Application, KnowledgeAttempt } from '../ports-rpl.ts'
import type { Deps } from '../ports.ts'
import { countedTest } from './knowledge.ts'

const Check = z.object({ checkedAt: z.string().max(40).nullable(), answers: z.array(z.array(z.number().int().min(0).max(50)).max(50)).max(50) })
/** Each row also reads that worker's tests. */
const LIST_LIMIT = 100

export const testRoutes = new Hono<AppEnv>()

testRoutes.use('*', async (c, next) => {
  if (!c.get('user').assessor) throw new ApiFailure(403, 'assessor_only', 'Only assessors can open this.')
  await next()
  c.header('Cache-Control', 'private, no-store')
})

testRoutes.get('/', async (c) => {
  const deps = c.get('deps')
  const rows = await Promise.all(
    (await deps.rpl.listApplications(LIST_LIMIT)).map(async (a) => {
      const test = await countedTest(deps, a.uid, a.trade)
      return test && item(a, test)
    }),
  )
  const tests = rows.filter((r) => r !== null)
  tests.sort((a, b) => Number(b.state === 'to-check') - Number(a.state === 'to-check') || b.finishedAt.localeCompare(a.finishedAt))
  return c.json({ tests })
})

testRoutes.get('/:uid', async (c) => {
  const { application, test } = await find(c.get('deps'), c.req.param('uid'))
  return c.json<AssessorTest>(view(application, test))
})

testRoutes.get('/:uid/:attemptId/answers/:n', async (c) => {
  const { application, test } = await find(c.get('deps'), c.req.param('uid'), c.req.param('attemptId'))
  const n = Number(c.req.param('n'))
  if (!hasAudio(test, n)) throw new ApiFailure(404, 'no_file', 'There is no file to show.')
  return c.json<PlaybackResponse>(
    await openFile(c.get('deps'), c.get('user'), 'assessor', { uid: application.uid, item: 'answer', ref: `${test.id}/${n + 1}`, bucket: 'private', path: test.answers[n]!.audioPath! }),
  )
})

testRoutes.post('/:uid/:attemptId/check', async (c) => {
  const { rpl, now } = c.get('deps')
  const by = c.get('user').uid
  const uid = c.req.param('uid')
  if (uid === by) throw new ApiFailure(403, 'own_application', 'You can’t assess yourself.')
  const body = await readBody(c.req, Check)
  const { application, test } = await find(c.get('deps'), uid, c.req.param('attemptId'))
  if (body.answers.length !== test.answers.length) throw new ApiFailure(400, 'marks_missing', 'Mark every answer before you send.')
  const answers = test.answers.map((x, n) => {
    const question = findQuestion(x.questionId)!
    const picked = new Set(body.answers[n])
    if ([...picked].some((i) => i >= question.points.length)) throw new ApiFailure(400, 'bad_request', 'No such marking point.')
    if (picked.size && x.transcript === null) throw new ApiFailure(400, 'nothing_said', 'The worker did not answer this question.')
    return { marks: Math.min(picked.size, question.marks), points: question.points.filter((_, i) => picked.has(i)) }
  })
  const saved = await rpl.changeAttempt(test.id, (current) => {
    // The worker may have deleted their data meanwhile. Don't write any of it back.
    if (!current) throw new ApiFailure(404, 'test_not_found', 'No such test.')
    if (current.review) throw new ApiFailure(409, 'test_decided', 'An officer has already decided on this test.')
    if ((current.check?.at ?? null) !== body.checkedAt) throw new ApiFailure(409, 'marks_changed', 'Another assessor has changed these marks. Reload to see them.')
    return { ...current, check: { at: now().toISOString(), by, answers } }
  })
  return c.json<AssessorTest>(view(application, saved))
})

/** Only the test that counts can be opened or checked. */
async function find(deps: Deps, uid: string, attemptId?: string) {
  const application = await deps.rpl.getApplication(uid)
  const test = application && (await countedTest(deps, uid, application.trade))
  if (!test) throw new ApiFailure(404, 'test_not_found', 'No such test.')
  if (attemptId && test.id !== attemptId) throw new ApiFailure(409, 'newer_test', 'The worker has taken a newer test. Reload to see it.')
  return { application, test }
}

const item = (a: Application, test: KnowledgeAttempt): AssessorTestItem => ({
  uid: a.uid,
  fullName: a.fullName,
  trade: test.trade,
  language: test.language,
  finishedAt: test.finishedAt!,
  state: test.review?.decision ?? (test.check ? 'checked' : 'to-check'),
  ...totals(checkedAnswers(test)),
})
const view = (a: Application, test: KnowledgeAttempt): AssessorTest => ({
  ...item(a, test),
  attemptId: test.id,
  checkedAt: test.check?.at ?? null,
  answers: checkedAnswers(test),
})
