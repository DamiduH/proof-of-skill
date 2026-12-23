import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readVideo } from '../src/lib/video.ts'
import { fixture } from './helpers.ts'

const read = (name: string) => readVideo(fixture(name))

test("reads Chrome's own recordings, whose WebM header has no length", async () => {
  for (const [name, mimeType] of [['chrome.webm', 'video/webm'], ['chrome.mp4', 'video/mp4']] as const) {
    const v = await read(name)
    assert.equal(v?.mimeType, mimeType)
    assert.equal(Math.round(v!.durationSec), 4)
  }
})

test('reads a QuickTime file, and refuses sound without a picture', async () => {
  assert.deepEqual(await read('phone.mov'), { mimeType: 'video/quicktime', durationSec: 6 })
  assert.equal(await read('audio.mp4'), null)
})
