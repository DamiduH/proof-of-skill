import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isRetryable, isTimeout } from '../src/services/gemini.ts'

const deadline = Object.assign(
  new Error('{"error":{"code":504,"message":"Deadline expired before operation could complete.","status":"DEADLINE_EXCEEDED"}}'),
  { status: 504 },
)

test('a Gemini 504 deadline counts as a timeout, not a retry', () => {
  assert.equal(isTimeout(deadline), true)
  assert.equal(isRetryable(deadline), false)
})

test('busy and quota errors are retried, bad keys are not', () => {
  assert.equal(isRetryable(new Error('503 UNAVAILABLE: The model is overloaded')), true)
  assert.equal(isRetryable(new Error('429 RESOURCE_EXHAUSTED')), true)
  assert.equal(isRetryable(new Error('400 API_KEY_INVALID')), false)
  assert.equal(isTimeout(new Error('400 API_KEY_INVALID')), false)
})
