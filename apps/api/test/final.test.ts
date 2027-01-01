import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { CHECKLISTS, criteriaFor, finalSlots } from '@pos/shared'
import { setup } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 1, 2, 3])
const UNITS = CHECKLISTS.electrician!.units.map((u) => u.id)
const marks = (notYet: string[] = []) => Object.fromEntries(UNITS.map((u) => [u, notYet.includes(u) ? 'not-yet' : 'competent']))
type S = ReturnType<typeof setup>
const pathOf = (url: string) => url.replace('https://private.test/upload/', '')
const OFFICER = '/v1/officer/applications/worker-1'

async function addDocument(s: S, type: string) {
  const { json } = await s.call('POST', `/v1/application/documents/${type}/upload-url`, { as: 'worker', body: { sizeBytes: JPEG.length } })
  s.objects.set(pathOf(json.uploadUrl), JPEG)
  const saved = await s.call('POST', `/v1/application/documents/${type}/confirm`, { as: 'worker' })
  return saved.json.application.documents[type].uploadedAt as string
}
async function accept(s: S, type: string) {
  const uploadedAt = await addDocument(s, type)
  const { updatedAt } = (await s.call('GET', OFFICER, { as: 'officer' })).json
  await s.call('POST', `${OFFICER}/documents/${type}/decision`, { as: 'officer', body: { decision: 'accepted', uploadedAt, updatedAt } })
}
async function approvedTest(s: S) {
  const { json } = await s.call('POST', '/v1/knowledge/attempts', { as: 'worker' })
  const base = `/v1/knowledge/attempts/${json.attemptId}`
  for (let n = 0; n < 5; n++) for (const step of ['open', 'confirm']) await s.call('POST', `${base}/questions/${n}/${step}`, { as: 'worker' })
  await s.call('POST', `${base}/finish`, { as: 'worker' })
  const { checkedAt } = (await s.call('POST', `/v1/tests/worker-1/${json.attemptId}/check`, { as: 'assessor', body: { checkedAt: null, answers: [[], [], [], [], []] } })).json
  await s.call('POST', `${OFFICER}/test/${json.attemptId}/decision`, { as: 'officer', body: { decision: 'approved', checkedAt } })
}
const worker = async (s: S) => (await s.call('GET', '/v1/final', { as: 'worker' })).json
const book = (s: S, slot?: string) => s.call('POST', '/v1/final/book', { as: 'worker', body: { slot: slot ?? finalSlots(s.deps.now())[0] } })
const TASKS = criteriaFor('electrician').filter((c) => c.filmable)
/** A clip the worker sent, as the web app and the assessor leave it. `decision` is null while nobody has decided. */
function sendClip(s: S, n: number, decision: 'approved' | 'rejected' | null) {
  const { id: criterionId, unitId } = TASKS[n]!
  s.clips.set(`sent-${n}`, {
    uid: 'worker-1', criterionId, unitId, status: 'submitted', analysis: { matches: [{ criterion_id: criterionId }] },
    decision: decision && { status: decision, items: { [criterionId]: { status: decision } } },
  } as never)
}
const portfolio = (s: S, approved = true, as = 'assessor') => s.call('POST', '/v1/portfolios/worker-1/decision', { as, body: { approved } })
async function booked() {
  const s = setup()
  await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
  await accept(s, 'nic')
  await accept(s, 'gn-certificate')
  await approvedTest(s)
  sendClip(s, 0, 'approved')
  await portfolio(s)
  assert.equal((await book(s)).status, 200)
  const id = (await worker(s)).final.id as string
  const at = (as: string, path = '', body?: unknown) => s.call(path === '' || path === '/face' ? 'GET' : 'POST', `/v1/finals/${id}${path}`, { as, body })
  return { s, id, at }
}

describe('final assessment', () => {
  test('opens only when officials have approved every earlier step', async () => {
    const s = setup()
    assert.deepEqual((await worker(s)).missing, ['route'])
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    assert.deepEqual((await worker(s)).missing, ['documents', 'test', 'portfolio'])
    assert.equal((await book(s)).json.error.code, 'not_ready')
    await accept(s, 'nic')
    await addDocument(s, 'gn-certificate')
    assert.deepEqual((await worker(s)).missing, ['documents', 'test', 'portfolio'], 'added is not accepted')
    await accept(s, 'gn-certificate')
    await approvedTest(s)
    assert.equal((await portfolio(s, true, 'worker')).status, 403)
    assert.equal((await portfolio(s, true, 'officer')).status, 403)
    sendClip(s, 0, 'approved')
    await portfolio(s)
    assert.deepEqual((await worker(s)).missing, [])
    await portfolio(s, false)
    assert.deepEqual((await worker(s)).missing, ['portfolio'])
  })

  test('a portfolio needs an approved task, and a decision on every clip', async () => {
    const s = setup()
    assert.equal((await portfolio(s)).json.error.code, 'join_first')
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    assert.equal((await portfolio(s)).json.error.code, 'no_approved_tasks')
    sendClip(s, 0, 'rejected')
    assert.equal((await portfolio(s)).json.error.code, 'no_approved_tasks')
    sendClip(s, 1, 'approved')
    sendClip(s, 2, null)
    assert.equal((await portfolio(s)).json.error.code, 'clips_undecided')
    sendClip(s, 2, 'rejected')
    assert.equal((await portfolio(s)).status, 200)
    assert.equal((await portfolio(s, false)).status, 200, 'taking it back needs nothing')
  })

  test('books one of the offered times and can change it until an assessor joins', async () => {
    const { s, id, at } = await booked()
    const slots = finalSlots(s.deps.now())
    assert.equal(slots[0], '2026-12-10T03:30:00.000Z', '9 am in Sri Lanka')
    assert.equal((await book(s, '2026-12-10T04:00:00.000Z')).json.error.code, 'slot_gone')
    assert.equal((await book(s, slots[3])).json.final.slot, slots[3])
    assert.equal(s.finals.size, 1)
    await at('assessor', '/join')
    assert.equal((await book(s, slots[4])).json.error.code, 'already_started')
    assert.equal((await worker(s)).final.id, id)
  })

  test('exactly two assessors, and no one else', async () => {
    const { s, id, at } = await booked()
    for (const as of ['worker', 'other', 'officer', 'admin']) {
      assert.equal((await at(as)).status, 403)
      assert.equal((await at(as, '/join')).status, 403)
      assert.equal((await s.call('GET', '/v1/finals', { as })).status, 403)
    }
    assert.equal((await at('assessor', '/sheet', { marks: marks() })).json.error.code, 'join_final_first')
    await at('assessor', '/join')
    await at('assessor', '/join')
    await at('assessor2', '/join')
    assert.equal((await at('assessor3', '/join')).json.error.code, 'seats_taken')
    assert.deepEqual(s.finals.get(id)!.assessors, ['assessor-1', 'assessor-2'])
  })

  test('marks stay hidden until both are sent; then only the units that differ can change', async () => {
    const { s, id, at } = await booked()
    await at('assessor', '/join')
    await at('assessor2', '/join')
    const { [UNITS[0]!]: _one, ...short } = marks()
    assert.equal((await at('assessor', '/sheet', { marks: short })).json.error.code, 'marks_missing')
    await at('assessor', '/sheet', { marks: marks([UNITS[1]!]) })
    const second = (await at('assessor2')).json
    assert.equal(second.otherSent, true)
    assert.equal(second.theirs, null)
    assert.equal((await at('assessor3')).json.theirs, null)

    const both = (await at('assessor2', '/sheet', { marks: marks() })).json
    assert.equal(both.state, 'differ')
    assert.equal(both.theirs[UNITS[1]!], 'not-yet')
    assert.equal((await worker(s)).final.result, null)
    assert.equal((await at('assessor2', '/sheet', { marks: marks([UNITS[1]!, UNITS[2]!]) })).json.error.code, 'unit_settled')
    const done = (await at('assessor2', '/sheet', { marks: marks([UNITS[1]!]) })).json
    assert.equal(done.result.outcome, 'not-yet')
    assert.equal((await at('assessor', '/sheet', { marks: marks() })).json.error.code, 'final_closed')

    const seen = (await worker(s)).final
    assert.equal(seen.result.units[UNITS[1]!], 'not-yet')
    assert.equal(seen.certificateCode, null)
    s.advance(60)
    assert.equal((await book(s)).status, 200, 'a new final can be booked')
    assert.notEqual((await worker(s)).final.id, id)
  })

  test('two Competent sheets make a certificate anyone can check, without private details', async () => {
    const { s, at } = await booked()
    for (const as of ['assessor', 'assessor2']) { await at(as, '/join'); await at(as, '/sheet', { marks: marks() }) }
    const { result, certificateCode: code } = (await worker(s)).final
    assert.equal(result.outcome, 'competent')
    const res = await s.call('GET', `/public/certificates/${code}`)
    assert.equal(res.status, 200)
    assert.deepEqual(Object.keys(res.json).sort(), ['code', 'fullName', 'issuedAt', 'level', 'sample', 'trade', 'units'])
    assert.equal(res.json.sample, true)
    assert.equal((await s.call('GET', `/public/certificates/${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8).toLowerCase()}`)).status, 200)
    assert.equal((await s.call('GET', '/public/certificates/AAAAAAAAAAAA')).status, 404)
    assert.equal((await s.call('GET', '/public/certificates/x')).status, 404)
    assert.equal((await book(s)).json.error.code, 'already_certified')
  })

  test('the assessors see the cropped face, only while the final is open, and no NIC details', async () => {
    const { s, at } = await booked()
    const crop = async () => {
      const { json } = await s.call('POST', `${OFFICER}/face/upload-url`, { as: 'officer', body: { sizeBytes: JPEG.length } })
      s.objects.set(pathOf(json.uploadUrl), JPEG)
      return { path: pathOf(json.uploadUrl), res: await s.call('POST', `${OFFICER}/face/confirm`, { as: 'officer' }) }
    }
    assert.equal((await s.call('POST', `${OFFICER}/face/upload-url`, { as: 'assessor', body: { sizeBytes: 7 } })).status, 403)
    const first = await crop()
    assert.ok(first.res.json.faceAt)
    assert.equal(JSON.stringify((await s.call('GET', '/v1/application', { as: 'worker' })).json).includes('faces/'), false)
    assert.equal((await at('assessor', '/face')).json.error.code, 'join_final_first')
    const view = (await at('assessor', '/join')).json
    assert.equal(view.hasFace, true)
    for (const secret of ['850611234V', '1985-03-01', 'Temple']) assert.equal(JSON.stringify(view).includes(secret), false)
    assert.match((await at('assessor', '/face')).json.url, /\/view\/faces\/worker-1\//)

    const second = await crop()
    assert.equal(s.objects.has(first.path), false, 'the old crop is deleted')
    await at('assessor', '/sheet', { marks: marks() })
    await at('assessor2', '/join')
    await at('assessor2', '/sheet', { marks: marks() })
    assert.equal((await at('assessor', '/face')).status, 404)

    // A new NIC photo takes the old face with it, and needs a check before a new crop.
    await addDocument(s, 'nic')
    assert.equal(s.objects.has(second.path), false)
    assert.equal((await s.call('POST', `${OFFICER}/face/upload-url`, { as: 'officer', body: { sizeBytes: 7 } })).json.error.code, 'accept_nic_first')
  })
})
