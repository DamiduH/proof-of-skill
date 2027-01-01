import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { findQuestion, questionsFor } from '@pos/shared/knowledge'
import { setup } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
type S = ReturnType<typeof setup>
const as = 'worker'

async function begin(s: S) {
  await s.call('POST', '/v1/application', { as, body: DETAILS })
  const { json } = await s.call('POST', '/v1/knowledge/attempts', { as })
  const base = `/v1/knowledge/attempts/${json.attemptId}`
  const q = (n: number, step: string, body?: unknown, who = as) => s.call(step === 'audio' ? 'GET' : 'POST', `${base}/questions/${n}/${step}`, { as: who, body })
  const record = async (n: number) => {
    const res = await q(n, 'upload-url', { sizeBytes: 5, mimeType: 'audio/webm;codecs=opus' })
    if (res.status === 200) s.objects.set(res.json.uploadUrl.replace('https://private.test/upload/', ''), new Uint8Array(5))
    return res
  }
  return { id: json.attemptId as string, start: json, base, q, record }
}

describe('knowledge test', () => {
  test('a whole test: record, transcribe, mark, finish', async () => {
    const s = setup()
    const a = await begin(s)
    assert.match(a.start.spokenCode, /^\d{4}$/)
    assert.equal(a.start.questions, 5)

    for (let n = 0; n < 5; n++) {
      const open = await a.q(n, 'open')
      assert.match(open.json.question, /[\u0D80-\u0DFF]/, 'in Sinhala')
      assert.equal(open.json.secondsLeft, 120)
      assert.equal((await a.record(n)).status, 200)
      const heard = await a.q(n, 'transcribe')
      assert.deepEqual(heard.json, { transcript: s.voice.transcript, canRetake: true, secondsLeft: 120 })
      const marked = await a.q(n, 'confirm')
      assert.equal(marked.json.marks, 1)
      assert.equal(marked.json.covered.length, 1)
    }
    const video = await s.call('POST', `${a.base}/recording-url`, { as, body: { sizeBytes: 9, mimeType: 'video/webm;codecs=vp9' } })
    s.objects.set(video.json.uploadUrl.replace('https://private.test/upload/', ''), new Uint8Array(9))
    const done = await s.call('POST', `${a.base}/finish`, { as })
    assert.equal(done.json.marks, 5)
    assert.equal(done.json.review, null)
    assert.deepEqual(done.json.flags, [])
    assert.deepEqual((await s.call('GET', '/v1/knowledge/result', { as })).json.result, done.json)
    assert.deepEqual((await s.call('POST', `${a.base}/finish`, { as })).json, done.json, 'finishing twice is safe')
    assert.equal((await s.call('GET', '/v1/knowledge/result', { as: 'other' })).json.result, null)
  })

  test('Gemini gets the question and the voice, never personal details; missed points are not shown', async () => {
    const s = setup()
    const a = await begin(s)
    await a.q(0, 'open')
    await a.record(0)
    await a.q(0, 'transcribe')
    const res = await a.q(0, 'confirm')
    const sent = JSON.stringify(s.geminiCalls)
    for (const secret of ['Sunil', '850611234V', '1985', 'Temple', 'Kurunegala', 'worker-1']) assert.equal(sent.includes(secret), false, secret)
    const { points } = findQuestion([...s.attempts.values()][0]!.answers[0]!.questionId)!
    // Leave out the worker's own words, which can happen to contain a point ("main switch").
    const shown = JSON.stringify(res.json).replaceAll(s.voice.transcript, '')
    for (const missed of points.slice(1)) assert.equal(shown.includes(missed), false, missed)
  })

  test('needs an application, and a Level 4 route', async () => {
    const s = setup()
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as })).json.error.code, 'join_first')
    await s.call('POST', '/v1/application', { as, body: { ...DETAILS, yearsExperience: 2 } })
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as })).json.error.code, 'not_level_4')
  })

  test('questions open one at a time, in order, and only for their owner', async () => {
    const s = setup()
    const a = await begin(s)
    assert.equal((await a.q(1, 'open')).json.error.code, 'wrong_order')
    assert.equal((await a.q(0, 'audio')).status, 409, 'no peeking at the audio')
    assert.equal((await a.q(0, 'confirm')).status, 409)
    assert.equal((await a.q(0, 'open', undefined, 'other')).status, 404)
    assert.equal((await a.q(7, 'open')).status, 404)
    assert.equal((await a.q(0, 'open')).status, 200)
    assert.equal((await a.q(0, 'audio')).status, 200)
  })

  test('the server keeps the clock; reopening does not restart it', async () => {
    const s = setup()
    const a = await begin(s)
    await a.q(0, 'open')
    s.advance(100)
    assert.equal((await a.q(0, 'open')).json.secondsLeft, 20)
    s.advance(31)
    assert.equal((await a.record(0)).json.error.code, 'time_up')
    const skipped = await a.q(0, 'confirm')
    assert.equal(skipped.json.marks, 0)
    assert.equal(s.geminiCalls.filter((x) => 'mark' in (x as object)).length, 0)
    assert.equal((await a.q(1, 'open')).status, 200)
  })

  test('one retake, with time given back for the wait', async () => {
    const s = setup()
    const a = await begin(s)
    await a.q(0, 'open')
    await a.record(0)
    await a.record(0) // same take: the first upload failed
    s.advance(115)
    assert.equal((await a.q(0, 'transcribe')).json.secondsLeft, 75)
    assert.equal((await a.record(0)).status, 200)
    assert.equal((await a.q(0, 'transcribe')).json.canRetake, false)
    assert.equal((await a.record(0)).json.error.code, 'no_retakes')
  })

  test('if marking fails the answer is kept and can be marked again; a marked answer is not marked twice', async () => {
    const s = setup()
    const a = await begin(s)
    await a.q(0, 'open')
    await a.record(0)
    await a.q(0, 'transcribe')
    for (const reply of [() => { throw new Error('503') }, () => ({})]) {
      s.voice.mark = reply
      assert.equal((await a.q(0, 'confirm')).json.error.code, 'marking_failed')
    }
    s.voice.mark = null
    assert.equal((await a.q(0, 'confirm')).json.marks, 1)
    const calls = s.geminiCalls.length
    assert.equal((await a.q(0, 'confirm')).json.marks, 1)
    assert.equal(s.geminiCalls.length, calls)
    assert.equal((await a.record(0)).json.error.code, 'not_open')
  })

  test('flags are timed by the server, and a missing camera recording is flagged', async () => {
    const s = setup()
    const a = await begin(s)
    assert.equal((await s.call('POST', `${a.base}/finish`, { as })).json.error.code, 'not_finished')
    await s.call('POST', `${a.base}/flags`, { as, body: { type: 'left-app', seconds: 6.4 } })
    assert.equal((await s.call('POST', `${a.base}/flags`, { as, body: { type: 'no-recording' } })).status, 400)
    for (let n = 0; n < 5; n++) { await a.q(n, 'open'); await a.q(n, 'confirm') }
    const { json } = await s.call('POST', `${a.base}/finish`, { as })
    assert.deepEqual(json.flags, [
      { type: 'left-app', at: '2026-12-09T10:00:00.000Z', seconds: 6 },
      { type: 'no-recording', at: '2026-12-09T10:00:00.000Z' },
    ])
    assert.equal((await s.call('POST', `${a.base}/flags`, { as, body: { type: 'left-app' } })).json.error.code, 'test_closed')
  })

  test('a test left halfway counts, and a new one needs the officer', async () => {
    const s = setup()
    const a = await begin(s)
    for (const step of ['open', 'confirm']) await a.q(0, step)
    await a.q(1, 'open')
    assert.equal((await s.call('GET', '/v1/knowledge/result', { as })).json.result, null, 'it may still be going on')
    const start = () => s.call('POST', '/v1/knowledge/attempts', { as })
    assert.equal((await start()).json.error.code, 'test_quit')
    assert.equal((await a.q(1, 'open')).json.error.code, 'test_closed')
    const { result } = (await s.call('GET', '/v1/knowledge/result', { as })).json
    assert.deepEqual(result.flags.map((f: { type: string }) => f.type), ['quit'])
    assert.equal(result.answers.length, 2, 'the questions they never saw stay unseen')
    const officer = '/v1/officer/applications/worker-1'
    assert.equal((await s.call('GET', '/v1/officer/applications', { as: 'officer' })).json.applications[0].test, 'assessor')
    assert.equal((await s.call('GET', officer, { as: 'officer' })).json.test.attemptId, a.id)
    await s.call('POST', `${officer}/test/${a.id}/decision`, { as: 'officer', body: { decision: 'again', reason: 'interrupted' } })
    assert.equal((await start()).status, 201)
  })

  test('leaving counts only once a question was shown', async () => {
    const s = setup()
    const a = await begin(s)
    const leave = (id: string, who = as) => s.call('POST', `/v1/knowledge/attempts/${id}/leave`, { as: who })
    assert.deepEqual((await leave(a.id)).json, { counts: false })
    const second = (await s.call('POST', '/v1/knowledge/attempts', { as })).json.attemptId
    await s.call('POST', `/v1/knowledge/attempts/${second}/questions/0/open`, { as })
    assert.equal((await a.q(0, 'open')).json.error.code, 'test_replaced', 'no second set of questions')
    assert.equal((await leave(second, 'other')).status, 404)
    assert.deepEqual((await leave(second)).json, { counts: true })
    assert.deepEqual((await leave(second)).json, { counts: true })
    assert.equal(s.attempts.get(second)!.flags.length, 1)
  })

  test('the officer sees a test the worker never came back to', async () => {
    const s = setup()
    const a = await begin(s)
    await a.q(0, 'open')
    const list = async () => (await s.call('GET', '/v1/officer/applications', { as: 'officer' })).json.applications[0].test
    s.advance(44 * 60)
    assert.equal(await list(), 'none')
    s.advance(2 * 60)
    assert.equal(await list(), 'assessor')
  })

  test('a daily limit protects the Gemini quota', async () => {
    const s = setup()
    await begin(s)
    for (let i = 0; i < 2; i++) assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as })).status, 201)
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as })).status, 429)
    s.advance(24 * 3600 + 1)
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as })).status, 201)
    assert.ok(questionsFor('electrician').length)
  })
})
