import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { setup } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 1, 2, 3])
const BASE = '/v1/officer/applications/worker-1'
const officer = { as: 'officer' }
type S = ReturnType<typeof setup>

async function addDocument(s: S, type: string, as = 'worker') {
  const { json } = await s.call('POST', `/v1/application/documents/${type}/upload-url`, { as, body: { sizeBytes: JPEG.length } })
  s.objects.set(json.uploadUrl.replace('https://private.test/upload/', ''), JPEG)
  const res = await s.call('POST', `/v1/application/documents/${type}/confirm`, { as })
  return res.json.application.documents[type].uploadedAt as string
}
/** One spoken answer, the rest left empty. */
async function takeTest(s: S) {
  const { json } = await s.call('POST', '/v1/knowledge/attempts', { as: 'worker' })
  const base = `/v1/knowledge/attempts/${json.attemptId}`
  const q = (n: number, step: string, body?: unknown) => s.call('POST', `${base}/questions/${n}/${step}`, { as: 'worker', body })
  await q(0, 'open')
  const { json: up } = await q(0, 'upload-url', { sizeBytes: 5, mimeType: 'audio/webm' })
  s.objects.set(up.uploadUrl.replace('https://private.test/upload/', ''), new Uint8Array(5))
  await q(0, 'transcribe')
  await q(0, 'confirm')
  for (let n = 1; n < 5; n++) { await q(n, 'open'); await q(n, 'confirm') }
  await s.call('POST', `${base}/finish`, { as: 'worker' })
  return json.attemptId as string
}
const join = (s: S, patch = {}) => s.call('POST', '/v1/application', { as: 'worker', body: { ...DETAILS, ...patch } })

describe('officer', () => {
  test('nobody else can open or decide anything, not even an assessor', async () => {
    const s = setup()
    await join(s)
    const uploadedAt = await addDocument(s, 'nic')
    const id = await takeTest(s)
    for (const as of ['worker', 'other', 'assessor', 'admin']) {
      for (const path of ['', '/documents/nic/view', `/test/${id}/recording`, `/test/${id}/answers/0`]) {
        assert.equal((await s.call('GET', BASE + path, { as })).status, 403, `${as} ${path}`)
      }
      assert.equal((await s.call('GET', '/v1/officer/applications', { as })).status, 403)
      assert.equal((await s.call('POST', `${BASE}/documents/nic/decision`, { as, body: { decision: 'accepted', uploadedAt } })).status, 403)
      assert.equal((await s.call('POST', `${BASE}/test/${id}/decision`, { as, body: { decision: 'approved' } })).status, 403)
    }
    assert.equal(s.applications.get('worker-1')!.documents.nic!.review, undefined)
  })

  test('the list shows what waits, without NIC number, address or birth date', async () => {
    const s = setup()
    await join(s)
    await addDocument(s, 'nic')
    await takeTest(s)
    const { json } = await s.call('GET', '/v1/officer/applications', officer)
    assert.deepEqual(json.applications, [{
      uid: 'worker-1', fullName: 'Sunil Perera', trade: 'electrician', district: 'Kurunegala', level: 4,
      documentsWaiting: 1, documentsMissing: 1, test: 'assessor', updatedAt: '2026-12-09T10:00:00.000Z',
    }])
  })

  test('accepts a document, or sends it back with a reason the worker sees', async () => {
    const s = setup()
    await join(s)
    const nic = await addDocument(s, 'nic')
    const gn = await addDocument(s, 'gn-certificate')
    assert.match((await s.call('GET', `${BASE}/documents/nic/view`, officer)).json.url, /private\.test\/view\/documents\/worker-1\/nic-.*ttl=300/)
    const decide = (type: string, body: unknown) => s.call('POST', `${BASE}/documents/${type}/decision`, { ...officer, body: { updatedAt: '2026-12-09T10:00:00.000Z', ...(body as object) } })
    assert.equal((await decide('nic', { decision: 'accepted', uploadedAt: nic })).json.application.documents.nic.review.decision, 'accepted')
    assert.equal((await decide('gn-certificate', { decision: 'again', uploadedAt: gn })).status, 400, 'a reason is needed')
    assert.equal((await decide('nic', { decision: 'again', uploadedAt: nic, reason: 'not-signed' })).json.error.code, 'bad_reason')
    assert.equal((await decide('gn-certificate', { decision: 'again', uploadedAt: gn, reason: 'not-signed' })).status, 200)
    assert.equal((await decide('employer-letter', { decision: 'accepted', uploadedAt: gn })).status, 404)

    const seen = (await s.call('GET', '/v1/application', { as: 'worker' })).json.application.documents
    assert.deepEqual(seen['gn-certificate'].review, { decision: 'again', reason: 'not-signed', at: '2026-12-09T10:00:00.000Z' })
    assert.equal(JSON.stringify(seen).includes('officer-1'), false, 'the worker does not see who decided')

    // A new photo has to be looked at again, and the old decision can't land on it.
    s.advance(60)
    await addDocument(s, 'gn-certificate')
    assert.equal((await decide('gn-certificate', { decision: 'accepted', uploadedAt: gn })).json.error.code, 'photo_replaced')
    assert.equal(s.applications.get('worker-1')!.documents['gn-certificate']!.review, undefined)
  })

  test('changing the details after a document was accepted puts it back in the queue; changing the language does not', async () => {
    const s = setup()
    await join(s)
    const uploadedAt = await addDocument(s, 'nic')
    await s.call('POST', `${BASE}/documents/nic/decision`, { ...officer, body: { decision: 'accepted', uploadedAt, updatedAt: uploadedAt } })
    await join(s, { language: 'ta' })
    assert.ok(s.applications.get('worker-1')!.documents.nic!.review)
    s.advance(60)
    await join(s, { nic: '860611234V', birthDate: '1986-03-01' })
    assert.equal(s.applications.get('worker-1')!.documents.nic!.review, undefined)
    const late = await s.call('POST', `${BASE}/documents/nic/decision`, { ...officer, body: { decision: 'accepted', uploadedAt, updatedAt: uploadedAt } })
    assert.equal(late.json.error.code, 'details_changed')
  })

  test('sees every marking point, the audio and the flags; the worker still does not see missed points', async () => {
    const s = setup()
    await join(s)
    const id = await takeTest(s)
    const { json } = await s.call('GET', BASE, officer)
    assert.equal(json.test.attemptId, id)
    assert.match(json.test.spokenCode, /^\d{4}$/)
    assert.equal(json.test.hasRecording, false)
    assert.equal(json.test.flags[0].type, 'no-recording')
    assert.equal(json.test.answers[0].points[0].quote, s.voice.transcript)
    assert.ok(json.test.answers.every((a: any) => a.points.length >= a.outOf))
    assert.match((await s.call('GET', `${BASE}/test/${id}/answers/0`, officer)).json.url, /\/view\/knowledge\/worker-1\//)
    assert.equal((await s.call('GET', `${BASE}/test/${id}/answers/1`, officer)).status, 404)
    assert.equal((await s.call('GET', `${BASE}/test/${id}/recording`, officer)).status, 404)
    assert.equal('points' in (await s.call('GET', '/v1/knowledge/result', { as: 'worker' })).json.result.answers[0], false)
    assert.equal(s.geminiCalls.some((x) => JSON.stringify(x).includes('Sunil')), false)
  })

  test('a test sent back can be taken again; an approved one is final for the worker', async () => {
    const s = setup()
    await join(s)
    const first = await takeTest(s)
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as: 'worker' })).json.error.code, 'already_sent')
    const decide = (id: string, body: unknown) => s.call('POST', `${BASE}/test/${id}/decision`, { ...officer, body })
    const result = async () => (await s.call('GET', '/v1/knowledge/result', { as: 'worker' })).json.result
    assert.equal((await decide(first, { decision: 'again' })).status, 400)
    await decide(first, { decision: 'again', reason: 'interrupted' })
    assert.deepEqual((await result()).review, { decision: 'again', reason: 'interrupted', at: '2026-12-09T10:00:00.000Z' })

    s.advance(60)
    const second = await takeTest(s)
    assert.equal((await result()).review, null)
    const { checkedAt } = (await s.call('POST', `/v1/tests/worker-1/${second}/check`, { as: 'assessor', body: { checkedAt: null, answers: [[0], [], [], [], []] } })).json
    assert.equal((await decide(first, { decision: 'approved', checkedAt })).json.error.code, 'newer_test')
    assert.equal((await decide(second, { decision: 'approved', checkedAt })).json.test.review.decision, 'approved')
    assert.equal((await s.call('POST', '/v1/knowledge/attempts', { as: 'worker' })).json.error.code, 'already_approved')
  })

  test('an officer can’t decide on their own application', async () => {
    const s = setup()
    await s.call('POST', '/v1/application', { as: 'officer', body: DETAILS })
    const uploadedAt = await addDocument(s, 'nic', 'officer')
    const res = await s.call('POST', '/v1/officer/applications/officer-1/documents/nic/decision', { ...officer, body: { decision: 'accepted', uploadedAt, updatedAt: uploadedAt } })
    assert.equal(res.json.error.code, 'own_application')
  })

  test('only an admin makes an officer', async () => {
    const s = setup()
    const body = { email: 'other@example.com' }
    assert.equal((await s.call('POST', '/v1/admin/officers', { ...officer, body })).status, 403)
    assert.equal((await s.call('POST', '/v1/admin/officers', { as: 'admin', body })).json.officer, true)
    assert.equal(s.claims.get('worker-2'), true)
  })
})
