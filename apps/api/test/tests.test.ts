import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { setup } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const OFFICER = '/v1/officer/applications/worker-1'
const assessor = { as: 'assessor' }
type S = ReturnType<typeof setup>

/** Question 1 answered by voice, the rest left empty. */
async function takeTest(s: S, as = 'worker') {
  await s.call('POST', '/v1/application', { as, body: DETAILS })
  const { json } = await s.call('POST', '/v1/knowledge/attempts', { as })
  const base = `/v1/knowledge/attempts/${json.attemptId}`
  const q = (n: number, step: string, body?: unknown) => s.call('POST', `${base}/questions/${n}/${step}`, { as, body })
  await q(0, 'open')
  const { json: up } = await q(0, 'upload-url', { sizeBytes: 5, mimeType: 'audio/webm' })
  s.objects.set(up.uploadUrl.replace('https://private.test/upload/', ''), new Uint8Array(5))
  await q(0, 'transcribe')
  await q(0, 'confirm')
  for (let n = 1; n < 5; n++) { await q(n, 'open'); await q(n, 'confirm') }
  await s.call('POST', `${base}/finish`, { as })
  return json.attemptId as string
}
const check = (s: S, id: string, first: number[], checkedAt: string | null = null, as = 'assessor') =>
  s.call('POST', `/v1/tests/worker-1/${id}/check`, { as, body: { checkedAt, answers: [first, [], [], [], []] } })
const approve = (s: S, id: string, checkedAt?: string) =>
  s.call('POST', `${OFFICER}/test/${id}/decision`, { as: 'officer', body: { decision: 'approved', checkedAt } })

describe('assessors check the knowledge test', () => {
  test('only assessors can open, hear or check a test', async () => {
    const s = setup()
    const id = await takeTest(s)
    for (const as of ['worker', 'other', 'officer', 'admin']) {
      for (const path of ['', '/worker-1', `/worker-1/${id}/answers/0`]) assert.equal((await s.call('GET', `/v1/tests${path}`, { as })).status, 403, `${as} ${path}`)
      assert.equal((await check(s, id, [0], null, as)).status, 403)
    }
    assert.equal(s.attempts.get(id)!.check, undefined)
  })

  test('sees the answers and the AI’s marks, but no personal details, camera recording or flags', async () => {
    const s = setup()
    const id = await takeTest(s)
    const { json: list } = await s.call('GET', '/v1/tests', assessor)
    assert.deepEqual(list.tests.map((x: any) => [x.uid, x.state, x.marks]), [['worker-1', 'to-check', 1]])
    const { json } = await s.call('GET', '/v1/tests/worker-1', assessor)
    assert.equal(json.answers[0].transcript, s.voice.transcript)
    assert.deepEqual(json.answers[0].points.slice(0, 2).map((p: any) => p.covered), [true, false])
    for (const secret of ['850611234V', 'Temple Road', '1985', 'flags', 'spokenCode', 'hasRecording']) assert.equal(JSON.stringify(json).includes(secret), false, secret)
    assert.match((await s.call('GET', `/v1/tests/worker-1/${id}/answers/0`, assessor)).json.url, /\/view\/knowledge\/worker-1\//)
    assert.equal((await s.call('GET', `/v1/tests/worker-1/${id}/answers/1`, assessor)).status, 404)
  })

  test('the assessor’s marks replace the AI’s for the officer and the worker, and the AI’s are kept', async () => {
    const s = setup()
    const id = await takeTest(s)
    const all = (await s.call('GET', '/v1/tests/worker-1', assessor)).json.answers[0]
    const { json } = await check(s, id, all.points.map((_: unknown, i: number) => i))
    assert.equal(json.state, 'checked')
    assert.equal(json.answers[0].marks, all.outOf)
    assert.equal(json.answers[0].aiMarks, 1)
    const seen = (await s.call('GET', OFFICER, { as: 'officer' })).json.test
    assert.equal(seen.marks, all.outOf)
    assert.ok(seen.answers[0].points.every((p: any) => p.covered))
    assert.equal(seen.answers[0].points[1].quote, null, 'the officer can tell which points the assessor added')
    assert.equal(s.attempts.get(id)!.answers[0]!.marks, 1)
    const result = await s.call('GET', '/v1/knowledge/result', { as: 'worker' })
    assert.equal(result.json.result.marks, all.outOf)
    assert.equal(JSON.stringify([seen, result.json]).includes('assessor-1'), false, 'nobody sees who checked')
  })

  test('the officer approves only after an assessor, and only the marks they saw', async () => {
    const s = setup()
    const id = await takeTest(s)
    assert.equal((await approve(s, id)).status, 400)
    assert.equal((await approve(s, id, '2026-12-09T10:00:00.000Z')).json.error.code, 'assessor_first')
    const first = (await check(s, id, [0])).json.checkedAt
    s.advance(60)
    const second = (await check(s, id, [0, 1], first, 'assessor2')).json.checkedAt
    assert.equal((await approve(s, id, first)).json.error.code, 'marks_changed')
    assert.equal((await approve(s, id, second)).json.test.review.decision, 'approved')
    assert.equal((await check(s, id, [], second)).json.error.code, 'test_decided')
  })

  test('an officer can ask for a new test without waiting for an assessor', async () => {
    const s = setup()
    const id = await takeTest(s)
    const res = await s.call('POST', `${OFFICER}/test/${id}/decision`, { as: 'officer', body: { decision: 'again', reason: 'not-visible' } })
    assert.equal(res.json.test.review.decision, 'again')
  })

  test('two assessors can’t overwrite each other unseen, and points need an answer', async () => {
    const s = setup()
    const id = await takeTest(s)
    await check(s, id, [0])
    assert.equal((await check(s, id, [1], null, 'assessor2')).json.error.code, 'marks_changed')
    const send = (answers: number[][]) => s.call('POST', `/v1/tests/worker-1/${id}/check`, { ...assessor, body: { checkedAt: null, answers } })
    assert.equal((await send([[0]])).json.error.code, 'marks_missing')
    assert.equal((await send([[40], [], [], [], []])).status, 400)
    assert.equal((await send([[0], [0], [], [], []])).json.error.code, 'nothing_said')
    assert.equal((await check(s, 'test-old', [0])).json.error.code, 'newer_test')
  })

  test('speech the AI missed can be heard and marked', async () => {
    const s = setup()
    s.voice.transcript = ''
    const id = await takeTest(s)
    assert.equal((await s.call('GET', '/v1/tests/worker-1', assessor)).json.answers[0].hasAudio, true)
    assert.equal((await check(s, id, [0])).json.answers[0].marks, 1)
  })

  test('an assessor can’t check their own test', async () => {
    const s = setup()
    const id = await takeTest(s, 'assessor')
    const res = await s.call('POST', `/v1/tests/assessor-1/${id}/check`, { ...assessor, body: { checkedAt: null, answers: [[0], [], [], [], []] } })
    assert.equal(res.json.error.code, 'own_application')
  })
})
