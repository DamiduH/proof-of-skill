import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listFiles, removeFiles } from '../src/services/bucket.ts'

type Bucket = Parameters<typeof listFiles>[0]
const file = (name: string) => ({ name, id: `id-${name}`, created_at: '2026-12-01T10:00:00Z' })

test('lists every page and every folder below', async () => {
  const many = Array.from({ length: 1003 }, (_, i) => file(`q${i}.webm`))
  const tree: Record<string, unknown[]> = { 'knowledge/u1': [{ name: 't1', id: null }, { name: 't2', id: null }], 'knowledge/u1/t1': many, 'knowledge/u1/t2': [file('camera.webm')] }
  const bucket = { list: async (path: string, { limit, offset }: { limit: number; offset: number }) => ({ data: (tree[path] ?? []).slice(offset, offset + limit), error: null }) } as unknown as Bucket
  const paths = (await listFiles(bucket, 'knowledge/u1')).map((f) => f.path)
  assert.equal(paths.length, 1004)
  assert.ok(paths.includes('knowledge/u1/t1/q1002.webm'))
  assert.ok(paths.includes('knowledge/u1/t2/camera.webm'))
  assert.deepEqual(await listFiles(bucket, 'knowledge/nobody'), [])
})

test('storage errors are thrown, and nothing is sent when there is nothing to delete', async () => {
  const calls: string[][] = []
  const bucket = (error: Error | null) =>
    ({ list: async () => ({ data: null, error }), remove: async (paths: string[]) => (calls.push(paths), { data: [], error }) }) as unknown as Bucket
  await removeFiles(bucket(null), [])
  assert.equal(calls.length, 0)
  await removeFiles(bucket(null), 'a/b.webm')
  assert.deepEqual(calls, [['a/b.webm']])
  await assert.rejects(listFiles(bucket(new Error('down')), 'a'), /down/)
  await assert.rejects(removeFiles(bucket(new Error('down')), ['a/b']), /down/)
})
