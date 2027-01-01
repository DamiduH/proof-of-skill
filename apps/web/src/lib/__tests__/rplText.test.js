import { describe, expect, test, vi } from 'vitest'
import { ERRORS, errorText, rplText, TEXT } from '../rplText'

vi.mock('../api', () => ({ api: vi.fn(), apiAudio: vi.fn(), publicApi: vi.fn(), ApiError: Error }))

/** Every key with its kind, so a missing line, a short list or a function swapped for a string shows up. */
const shape = (x) =>
  Array.isArray(x) ? x.map(shape) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x
const lines = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(lines) : [])
const SCRIPT = { si: /[\u0D80-\u0DFF]/, ta: /[\u0B80-\u0BFF]/ }

describe('RPL text', () => {
  test.each(['si', 'ta'])('%s has every line English has, in its own script', (lang) => {
    expect(shape(TEXT[lang])).toEqual(shape(TEXT.en))
    for (const line of lines(TEXT[lang])) expect(line).toMatch(SCRIPT[lang])
    for (const e of Object.values(ERRORS)) expect(e[lang]).toMatch(SCRIPT[lang])
  })

  test('errors follow the language, and English keeps the original message', () => {
    const e = Object.assign(new Error('Try again tomorrow.'), { code: 'too_many_tests' })
    expect(errorText(e, 'en')).toBe('Try again tomorrow.')
    expect(errorText(e, 'ta')).toBe(ERRORS.too_many_tests.ta)
    expect(errorText(new Error('boom'), 'si')).toMatch(SCRIPT.si)
    expect(rplText('fr')).toBe(TEXT.en)
    const refused = Object.assign(new Error('yearsExperience: Too big'), { code: 'bad_request' })
    expect(errorText(refused, 'en')).toBe('Something went wrong. Please try again.')
  })
})

test('a birth date reads the same in every time zone', async () => {
  const { dateOnly } = await import('../rpl')
  expect(dateOnly('1985-03-01', 'en')).toBe('1 March 1985')
  expect(dateOnly('1985-03-01', 'si')).toBe('1985 මාර්තු 1')
  expect(dateOnly('1985-03-01', 'ta')).toBe('1985 மார்ச் 1')
})

test('final times use Sri Lanka days in every language', async () => {
  const { slotDay } = await import('../rpl')
  const lateUtc = '2026-12-31T19:00:00.000Z' // already Friday 1 January in Colombo
  expect(slotDay(lateUtc)).toBe('Friday 1 January')
  expect(slotDay(lateUtc, 'si')).toBe('සිකුරාදා, ජනවාරි 1')
  expect(slotDay(lateUtc, 'ta')).toBe('வெள்ளி, ஜனவரி 1')
})
