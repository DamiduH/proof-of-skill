import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { setup, WORKER } from './fakes.ts'

const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '850611234v', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 1, 2, 3])

describe('POST /v1/application', () => {
  test('saves the details with a route the server worked out', async () => {
    const s = setup()
    const res = await s.call('POST', '/v1/application', { as: 'worker', body: { ...DETAILS, route: { level: 9 } } })
    assert.equal(res.status, 200)
    assert.equal(res.json.application.route.level, 4)
    assert.equal(res.json.application.nic, '850611234V')
    assert.equal('uid' in res.json.application, false)
    assert.equal(s.geminiCalls.length, 0)
  })

  test('refuses bad details', async () => {
    const s = setup()
    for (const bad of [
      { nic: '123' }, { birthDate: '1985-02-30' }, { trade: 'toString' }, { district: 'London' }, { heldLevel: 4 },
      { yearsExperience: 50 }, { birthDate: '2030-01-01' }, { startYear: 2027 }, { fullName: ' ' },
    ]) {
      const res = await s.call('POST', '/v1/application', { as: 'worker', body: { ...DETAILS, ...bad } })
      assert.equal(res.status, 400, JSON.stringify(bad))
    }
    assert.equal(s.applications.size, 0)
  })

  test('each worker sees only their own; not even an assessor sees another’s', async () => {
    const s = setup()
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    for (const as of ['other', 'assessor']) assert.equal((await s.call('GET', '/v1/application', { as })).json.application, null)
    assert.equal((await s.call('GET', '/v1/application')).status, 401)
  })
})

describe('documents', () => {
  const pathOf = (url: string) => url.replace('https://private.test/upload/', '')
  async function upload(s: ReturnType<typeof setup>, bytes: Uint8Array, type = 'nic') {
    const { json } = await s.call('POST', `/v1/application/documents/${type}/upload-url`, { as: 'worker', body: { sizeBytes: bytes.length } })
    s.objects.set(pathOf(json.uploadUrl), bytes)
    return { path: pathOf(json.uploadUrl), res: await s.call('POST', `/v1/application/documents/${type}/confirm`, { as: 'worker' }) }
  }

  test('a photo is stored, shown without its path, and replaces the old one', async () => {
    const s = setup()
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    const first = await upload(s, JPEG)
    assert.equal(first.res.status, 200)
    assert.deepEqual(Object.keys(first.res.json.application.documents.nic), ['uploadedAt'])
    const second = await upload(s, JPEG)
    assert.equal(s.objects.has(first.path), false, 'the old photo is deleted')
    assert.equal(s.objects.has(second.path), true)
    // Editing details later keeps the documents.
    const edited = await s.call('POST', '/v1/application', { as: 'worker', body: { ...DETAILS, address: '14 Temple Road' } })
    assert.ok(edited.json.application.documents.nic)
    assert.equal(s.geminiCalls.length, 0, 'documents never go to Gemini')
  })

  test('refuses a file that is not a JPEG, or one that still has EXIF, and deletes it', async () => {
    const s = setup()
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    const exif = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 9, ...new TextEncoder().encode('Exif\0\0'), 1])
    for (const bytes of [new TextEncoder().encode('%PDF-1.7'), exif]) {
      const { path, res } = await upload(s, bytes)
      assert.equal(res.status, 415)
      assert.equal(s.objects.has(path), false)
    }
  })

  test('needs details first, a known type and an upload', async () => {
    const s = setup()
    assert.equal((await s.call('POST', '/v1/application/documents/nic/upload-url', { as: 'worker', body: { sizeBytes: 9 } })).status, 409)
    await s.call('POST', '/v1/application', { as: 'worker', body: DETAILS })
    assert.equal((await s.call('POST', '/v1/application/documents/passport/upload-url', { as: 'worker', body: { sizeBytes: 9 } })).status, 404)
    assert.equal((await s.call('POST', '/v1/application/documents/nic/upload-url', { as: 'worker', body: { sizeBytes: 9e6 } })).status, 413)
    assert.equal((await s.call('POST', '/v1/application/documents/nic/confirm', { as: 'worker' })).status, 409)
    assert.ok(s.applications.has(WORKER.uid))
  })
})
