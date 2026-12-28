import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { criteriaFor } from '@pos/shared'
import { cleanUp, planCleanup } from '../src/lib/cleanup.ts'
import type { Application, FinalAssessment, KnowledgeAttempt } from '../src/ports-rpl.ts'
import type { ClipRecord, Take } from '../src/ports.ts'
import { setup } from './fakes.ts'

const DAY = 24 * 3600
const OLD = '2026-12-01T10:00:00.000Z'
const RESULT = '2026-12-09T10:00:00.000Z' // the fakes' clock starts here
const LATER = '2026-12-20T10:00:00.000Z'
const [A, B, C] = criteriaFor('electrician').filter((c) => c.filmable)
const cook = criteriaFor('cook').find((c) => c.filmable)!

/** A worker with a finished final and, before it, one of everything. */
function finished(uid = 'worker-1', { outcome = 'competent' }: { outcome?: 'competent' | 'not-yet' } = {}) {
  const s = setup()
  const file = (path: string, at = OLD) => {
    s.objects.set(path, new Uint8Array([1]))
    s.storedAt.set(path, new Date(at))
    return path
  }
  const clip = (id: string, criterionId: string, decision: unknown, { at = OLD, status = 'submitted' } = {}) => {
    const path = file(`${uid}/take-${id}.webm`, at)
    s.takes.set(`take-${id}`, { id: `take-${id}`, uid, criterionId, unitId: 'u', source: 'in-app', spokenCode: '1', issuedAt: new Date(at), expiresAt: new Date(at), status: 'done', storagePath: path, clipDocId: id } satisfies Take)
    s.clips.set(id, { uid, takeId: `take-${id}`, criterionId, storagePath: path, status, decision, recordedAt: new Date(at) } as unknown as ClipRecord & { recordedAt: Date })
  }
  const doc = (type: string, at = OLD) => ({ path: file(`documents/${uid}/${type}-1.jpg`, at), uploadedAt: at, review: { decision: 'accepted' as const, at: OLD, by: 'officer-1' } })
  s.applications.set(uid, {
    uid, trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', updatedAt: OLD, route: { level: 4, documents: [] },
    documents: { nic: doc('nic'), 'gn-certificate': doc('gn-certificate') },
    face: { path: file(`faces/${uid}/f1.jpg`), at: OLD, by: 'officer-1' },
    portfolio: { trade: 'electrician', at: OLD, by: 'assessor-1' }, pending: {},
  } as unknown as Application)
  s.attempts.set('test-1', {
    id: 'test-1', uid, trade: 'electrician', startedAt: OLD, finishedAt: OLD, status: 'waiting-for-officer', flags: [], review: { decision: 'approved', at: OLD, by: 'officer-1' },
    recordingPath: file(`knowledge/${uid}/test-1/camera-1.webm`),
    answers: [{ questionId: 'q', state: 'done', transcript: 'switch it off', marks: 2, covered: [], audioPath: file(`knowledge/${uid}/test-1/q1-b.webm`) }],
  } as unknown as KnowledgeAttempt)
  file(`knowledge/${uid}/test-1/q1-a.webm`) // the answer they recorded again: no record points to it
  const final = { id: `${uid}_1`, uid, trade: 'electrician', fullName: 'Sunil Perera', slot: OLD, bookedAt: OLD, assessors: [], sheets: {}, language: 'si', result: { outcome, at: RESULT, units: {} }, certificate: null } satisfies FinalAssessment
  s.finals.set(final.id, final)
  return { ...s, uid, file, clip, doc, final }
}

describe('automatic cleanup', () => {
  test('nothing before 90 days, and a plan alone deletes nothing', async () => {
    const s = finished()
    s.clip('rejected', A!.id, { items: { [A!.id]: { status: 'rejected' } } })
    s.advance(89 * DAY)
    assert.deepEqual(await planCleanup(s.deps), [])
    s.advance(DAY)
    const before = s.objects.size
    assert.equal((await planCleanup(s.deps)).length, 1)
    assert.equal(s.objects.size, before)
    assert.equal(s.clips.size, 1)
  })

  test('removes photos, recordings and unused clips; keeps approved clips, answers, marks and the result', async () => {
    const s = finished()
    s.clip('approved', A!.id, { items: { [A!.id]: { status: 'approved' }, [B!.id]: { status: 'rejected' } } })
    s.clip('older', C!.id, { status: 'approved' })
    s.clip('rejected', A!.id, { items: { [A!.id]: { status: 'rejected' } } })
    s.clip('undecided', B!.id, null)
    s.clip('draft', B!.id, null, { status: 'draft' })
    s.clip('cook', cook.id, null)
    s.takes.set('refused', { ...s.takes.get('take-draft')!, id: 'refused', status: 'rejected', clipDocId: undefined, storagePath: s.file('worker-1/refused.webm') })
    s.file('documents/worker-1/nic-old.jpg') // sent, never confirmed
    s.file('documents/worker-2/nic-1.jpg')
    s.advance(91 * DAY)
    for (const plan of await planCleanup(s.deps)) await cleanUp(s.deps, plan)

    assert.deepEqual([...s.clips.keys()].sort(), ['approved', 'cook', 'older'])
    assert.deepEqual([...s.takes.keys()].sort(), ['take-approved', 'take-cook', 'take-older'])
    assert.deepEqual([...s.objects.keys()].sort(), ['documents/worker-2/nic-1.jpg', 'worker-1/take-approved.webm', 'worker-1/take-cook.webm', 'worker-1/take-older.webm'])
    const a = s.applications.get('worker-1')!
    assert.equal(a.nic, '850611234V')
    assert.equal(a.face, undefined)
    assert.equal(a.documents.nic!.path, null)
    assert.equal(a.documents.nic!.review!.decision, 'accepted')
    const t = s.attempts.get('test-1')!
    assert.equal(t.recordingPath, null)
    assert.equal(t.answers[0]!.audioPath, null)
    assert.equal(t.answers[0]!.transcript, 'switch it off')
    assert.equal(t.answers[0]!.marks, 2)
    assert.equal(s.finals.size, 1)
    assert.deepEqual(await planCleanup(s.deps), [], 'a second run finds nothing')
  })

  test('waits while another final is booked, or while a later result counts its days', async () => {
    const s = finished('worker-1', { outcome: 'not-yet' })
    const next: FinalAssessment = { ...s.final, id: 'worker-1_2', result: null }
    s.finals.set(next.id, next)
    s.advance(200 * DAY)
    assert.deepEqual(await planCleanup(s.deps), [])
    s.finals.set(next.id, { ...next, result: { outcome: 'competent', at: s.deps.now().toISOString(), units: {} } })
    s.advance(89 * DAY)
    assert.deepEqual(await planCleanup(s.deps), [])
    s.advance(2 * DAY)
    assert.equal((await planCleanup(s.deps)).length, 1)
  })

  test('after "not yet competent" the documents are asked for again, and newer evidence stays', async () => {
    const s = finished('worker-1', { outcome: 'not-yet' })
    s.clip('new', A!.id, null, { at: LATER })
    s.applications.get('worker-1')!.documents['gn-certificate'] = s.doc('gn-certificate', LATER)
    s.advance(91 * DAY)
    for (const plan of await planCleanup(s.deps)) await cleanUp(s.deps, plan)
    const { documents } = s.applications.get('worker-1')!
    assert.deepEqual(Object.keys(documents), ['gn-certificate'])
    assert.ok(s.objects.has(documents['gn-certificate']!.path!))
    assert.ok(s.clips.has('new'))
  })

  test('documents stay while the worker is applying for another trade', async () => {
    const s = finished()
    s.applications.get('worker-1')!.trade = 'cook'
    s.advance(91 * DAY)
    const [plan] = await planCleanup(s.deps)
    assert.deepEqual(plan!.documents, [])
    assert.ok(plan!.privateFiles.every((p) => p.startsWith('knowledge/')))
  })

  test('if storage fails, the records stay so the next run can finish', async () => {
    const s = finished()
    s.clip('rejected', A!.id, { status: 'rejected' })
    s.advance(91 * DAY)
    const [plan] = await planCleanup(s.deps)
    const storage = { ...s.deps.storage, remove: async () => { throw new Error('storage down') } }
    await assert.rejects(cleanUp({ ...s.deps, storage }, plan!))
    assert.ok(s.clips.has('rejected'))
    assert.equal(s.applications.get('worker-1')!.documents.nic!.path, 'documents/worker-1/nic-1.jpg')
  })
})

describe('POST /v1/account/delete', () => {
  const remove = (s: ReturnType<typeof setup>, as = 'worker', body: unknown = { confirm: true }) => s.call('POST', '/v1/account/delete', { as, body })

  test('deletes everything about the worker and nothing about anyone else', async () => {
    const s = finished()
    s.clip('approved', A!.id, { status: 'approved' })
    s.finals.get('worker-1_1')!.certificate = { code: '23456789ABCD', issuedAt: RESULT }
    s.consents.add('worker-1/v1').add('worker-10/v1')
    s.profiles.add('worker-1').add('worker-10')
    for (const path of ['worker-10/a.webm', 'documents/worker-10/nic-1.jpg']) s.file(path)
    s.clips.set('theirs', { ...s.clips.get('approved')!, uid: 'worker-10' })
    assert.equal((await s.call('GET', '/public/certificates/23456789ABCD')).status, 200)

    const res = await remove(s)
    assert.equal(res.status, 200)
    assert.deepEqual([...s.objects.keys()].sort(), ['documents/worker-10/nic-1.jpg', 'worker-10/a.webm'])
    assert.deepEqual([...s.clips.keys()], ['theirs'])
    for (const left of [s.takes, s.applications, s.attempts, s.finals]) assert.equal(left.size, 0)
    assert.deepEqual([...s.consents], ['worker-10/v1'])
    assert.deepEqual([...s.profiles], ['worker-10'])
    assert.deepEqual(s.deletedUsers, ['worker-1'])
    assert.equal((await s.call('GET', '/public/certificates/23456789ABCD')).status, 404)
  })

  test('works without agreeing first, but needs a sign-in and the confirmation', async () => {
    const s = setup({ consentEnforce: true })
    assert.equal((await s.call('POST', '/v1/account/delete', { body: { confirm: true } })).status, 401)
    assert.equal((await remove(s, 'worker', {})).status, 400)
    assert.equal(s.deletedUsers.length, 0)
    assert.equal((await remove(s)).status, 200)
  })

  test('assessor and officer accounts are refused', async () => {
    const s = setup()
    for (const as of ['assessor', 'officer']) {
      const res = await remove(s, as)
      assert.equal(res.status, 409)
      assert.equal(res.json.error.code, 'staff_account')
    }
    assert.equal(s.deletedUsers.length, 0)
  })

  test('if a file will not go, the account stays so the worker can try again', async () => {
    const s = finished()
    const { remove: works } = s.deps.privateFiles
    s.deps.privateFiles.remove = async () => {}
    const res = await remove(s)
    assert.equal(res.status, 502)
    assert.equal(s.deletedUsers.length, 0)
    assert.equal(s.applications.size, 1)
    s.deps.privateFiles.remove = works
    assert.equal((await remove(s)).status, 200)
    assert.equal(s.objects.size, 0)
  })

  test('a clip still being checked is not saved after the data is deleted', async () => {
    const s = setup()
    const { json } = await s.call('POST', '/v1/takes', { as: 'worker', body: { criterionId: A!.id } })
    const { fixture } = await import('./helpers.ts')
    const { sha256 } = await import('./fakes.ts')
    const bytes = fixture('chrome.webm')
    const up = await s.call('POST', `/v1/takes/${json.takeId}/upload-url`, { as: 'worker', body: { sha256: sha256(bytes), sizeBytes: bytes.byteLength, mimeType: 'video/webm', durationSec: 2 } })
    s.objects.set(up.json.storagePath, bytes)
    const { analyzeClip } = s.deps.gemini
    s.deps.gemini.analyzeClip = async (input) => {
      assert.equal((await remove(s)).status, 200)
      return analyzeClip(input)
    }
    assert.equal((await s.call('POST', `/v1/takes/${json.takeId}/analyze`, { as: 'worker', body: {} })).status, 404)
    assert.equal(s.clips.size, 0)
  })
})
