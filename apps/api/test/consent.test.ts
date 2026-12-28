import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { CONSENT_VERSION, finalSlots } from '@pos/shared'
import { setup } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234V', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const agreed = `worker-1/${CONSENT_VERSION}`

describe('consent (CONSENT_ENFORCE)', () => {
  test('no details, documents, test or booking before the worker agrees', async () => {
    const s = setup({ consentEnforce: true })
    const post = (path: string, body?: unknown) => s.call('POST', path, { as: 'worker', body })
    const steps: [path: string, body: unknown, after: number][] = [
      ['/v1/application', DETAILS, 200],
      ['/v1/application/documents/nic/upload-url', { sizeBytes: 7 }, 200],
      ['/v1/knowledge/attempts', undefined, 201],
      ['/v1/final/book', { slot: finalSlots(s.deps.now())[0] }, 409], // earlier steps are not approved yet
    ]
    for (const [path, body] of steps) {
      const res = await post(path, body)
      assert.equal(res.status, 403, path)
      assert.equal(res.json.error.code, 'consent_needed', path)
    }
    assert.equal(s.applications.size, 0)
    s.consents.add(agreed)
    for (const [path, body, after] of steps) assert.equal((await post(path, body)).status, after, path)
  })

  test('a test already under way can be finished when the text changes', async () => {
    const s = setup({ consentEnforce: true })
    s.consents.add(agreed)
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    const { json } = await s.call('POST', '/v1/knowledge/attempts', { as: 'worker' })
    s.consents.delete(agreed)
    const opened = await s.call('POST', `/v1/knowledge/attempts/${json.attemptId}/questions/0/open`, { as: 'worker' })
    assert.equal(opened.status, 200)
  })
})
