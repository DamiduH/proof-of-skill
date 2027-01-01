import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import type { Application, FinalAssessment, KnowledgeAttempt } from '../src/ports-rpl.ts'
import { setup } from './fakes.ts'

const AT = '2026-12-09T09:00:00Z'
function withWorker() {
  const s = setup()
  s.clips.set('c1', { uid: 'worker-1', storagePath: 'worker-1/c1.webm', recordedAt: new Date(AT) } as never)
  s.applications.set('worker-1', {
    uid: 'worker-1', trade: 'cook', fullName: 'Sunil Perera', nic: '850611234V', updatedAt: AT, pending: {}, route: { documents: ['nic'], level: 4 },
    documents: { nic: { path: 'documents/worker-1/nic.jpg', uploadedAt: AT } }, face: { path: 'faces/worker-1/f.jpg', at: AT, by: 'officer-1' },
  } as unknown as Application)
  s.attempts.set('t1', {
    id: 't1', uid: 'worker-1', trade: 'cook', language: 'en', spokenCode: '1234', startedAt: AT, finishedAt: AT, status: 'waiting-for-officer', flags: [],
    recordingPath: 'knowledge/worker-1/t1/r.webm', answers: [],
  } as KnowledgeAttempt)
  s.finals.set('f1', { id: 'f1', uid: 'worker-1', trade: 'cook', slot: AT, assessors: ['assessor-1'], sheets: {}, result: null, certificate: null } as unknown as FinalAssessment)
  return s
}
const open = (s: ReturnType<typeof setup>, as: string, path: string) => s.call('GET', `/v1${path}`, { as })
const rows = (s: ReturnType<typeof setup>) => [...s.accessLog.values()].map((r) => [r.by, r.role, r.uid, r.item, r.ref])
const WORKER = '/officer/applications/worker-1'

describe('the access log', () => {
  test('records what each assessor and officer opened, without the worker’s details', async () => {
    const s = withWorker()
    for (const [as, path] of [['assessor', '/clips/c1/playback'], ['assessor', '/finals/f1/face'], ['officer', WORKER], ['officer', `${WORKER}/documents/nic/view`], ['officer', `${WORKER}/test/t1/recording`]] as const) {
      assert.equal((await open(s, as, path)).status, 200, path)
    }
    assert.deepEqual(rows(s), [
      ['assessor-1', 'assessor', 'worker-1', 'clip', 'c1'],
      ['assessor-1', 'assessor', 'worker-1', 'face', 'f1'],
      ['officer-1', 'officer', 'worker-1', 'details', 'application'],
      ['officer-1', 'officer', 'worker-1', 'document', 'nic'],
      ['officer-1', 'officer', 'worker-1', 'test-video', 't1'],
    ])
    const kept = JSON.stringify([...s.accessLog.values()])
    for (const secret of ['850611234V', 'Sunil', '.jpg', '.webm']) assert.equal(kept.includes(secret), false, secret)
  })

  test('a link renewed while watching stays one record; an hour later it is a new one', async () => {
    const s = withWorker()
    await open(s, 'assessor', '/clips/c1/playback')
    s.advance(240)
    await open(s, 'assessor', '/clips/c1/playback')
    const [only, ...more] = [...s.accessLog.values()]
    assert.equal(more.length, 0)
    assert.deepEqual([only!.at, only!.lastAt], ['2026-12-09T10:00:00.000Z', '2026-12-09T10:04:00.000Z'])
    s.advance(3600)
    await open(s, 'assessor', '/clips/c1/playback')
    assert.equal(s.accessLog.size, 2)
  })

  test('no record for a worker watching their own clip, or for someone who was refused', async () => {
    const s = withWorker()
    assert.equal((await open(s, 'worker', '/clips/c1/playback')).status, 200)
    assert.equal((await open(s, 'other', '/clips/c1/playback')).status, 404)
    assert.equal((await open(s, 'assessor', `${WORKER}/documents/nic/view`)).status, 403)
    assert.equal(s.accessLog.size, 0)
  })

  test('gives no link when the record can’t be saved', async () => {
    const s = withWorker()
    s.deps.accessLog.record = async () => { throw new Error('database down') }
    for (const [as, path] of [['assessor', '/clips/c1/playback'], ['officer', `${WORKER}/documents/nic/view`], ['officer', WORKER]] as const) {
      const r = await open(s, as, path)
      assert.equal(r.status, 500, path)
      assert.equal(JSON.stringify(r.json).includes('http'), false)
    }
  })

  test('only admins can read it, newest first', async () => {
    const s = withWorker()
    await open(s, 'assessor', '/clips/c1/playback')
    s.advance(60)
    await open(s, 'officer', WORKER)
    for (const as of ['worker', 'assessor', 'officer']) assert.equal((await open(s, as, '/admin/access-log')).status, 403, as)
    const { json } = await open(s, 'admin', '/admin/access-log')
    assert.deepEqual(json.entries.map((e: any) => e.byEmail), ['officer@example.com', 'assessor@example.com'])
  })

  test('goes when the worker deletes their account', async () => {
    const s = withWorker()
    await open(s, 'assessor', '/clips/c1/playback')
    s.accessLog.set('x', { ...[...s.accessLog.values()][0]!, uid: 'worker-2' })
    assert.equal((await s.call('POST', '/v1/account/delete', { as: 'worker', body: { confirm: true } })).status, 200)
    assert.deepEqual([...s.accessLog.values()].map((r) => r.uid), ['worker-2'])
  })

  test('no route makes a viewing link by itself', () => {
    const dir = new URL('../src/routes/', import.meta.url)
    for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8'), /create(Playback|View)Url/, `${file}: use openFile() from lib/access-log.ts`)
  })
})
