import { describe, expect, test, vi } from 'vitest'
import { DOCUMENT_REASONS, languageOf, TEST_REASONS } from '@pos/shared'
import { mapNotes, notesToTranslate } from '../analysisIn'
import { CONSENT_TEXT } from '@pos/shared'
import { ACCOUNT_TEXT } from '../accountText'
import { PRIVACY_TEXT } from '../privacyText'
import { AUTO_DELETE_ON } from '@pos/shared/retention'
import { DESK_ERRORS, DESK_TEXT, deskError } from '../deskText'
import { englishReason, REJECT_REASONS, reasonIn } from '../review'
import { slotTime } from '../rpl'
import { ERRORS } from '../rplText'
import { WORK_TEXT } from '../workText'

vi.mock('../api', () => ({ api: vi.fn(), apiAudio: vi.fn(), publicApi: vi.fn(), ApiError: Error }))
vi.mock('../gemini', () => ({ translateNotes: vi.fn() }))

const SCRIPT = { si: /[\u0D80-\u0DFF]/, ta: /[\u0B80-\u0BFF]/ }
/** Every line as [path, text]. Lines with a number or a name in them are called with 2, 3. */
const lines = (x, path = '') =>
  typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => lines(v, `${path}.${k}`)) : [[path, typeof x === 'function' ? x(2, 3) : x]]

describe.each([['worker', WORK_TEXT], ['desk', DESK_TEXT], ['desk errors', DESK_ERRORS], ['account', ACCOUNT_TEXT], ['privacy', PRIVACY_TEXT]])('%s text', (_name, TEXT) => {
  test.each(['si', 'ta'])('%s has every line, in its own script and with the same numbers', (lang) => {
    const own = lines(TEXT[lang])
    const english = lines(TEXT.en)
    expect(own.map(([path]) => path)).toEqual(english.map(([path]) => path))
    const other = lang === 'si' ? 'ta' : 'si'
    for (const [path, text] of own) {
      if (path.startsWith('.languages') || path.endsWith('.id')) continue
      expect(text, path).toMatch(SCRIPT[lang])
      expect(text, path).not.toMatch(SCRIPT[other])
    }
  })
})

test('RPL is always written in English letters', () => {
  const all = [WORK_TEXT, DESK_TEXT, ACCOUNT_TEXT, PRIVACY_TEXT, ERRORS, DOCUMENT_REASONS, TEST_REASONS].flatMap((x) => lines(x)).map(([, text]) => text).join('\n')
  expect(all).not.toMatch(/පූර්ව ඉගෙනුම්|முன் கற்ற|முன்னைய கற்ற/)
})

test('a sent-back reason reads in the assessor’s language, and their own note stays as written', () => {
  const reasonCodes = ['safety', 'no_why']
  const decision = { reasonCodes, reason: englishReason(reasonCodes, 'Wear gloves.') }
  const si = (code) => REJECT_REASONS.find((r) => r.code === code).si
  expect(reasonIn(decision, 'si')).toBe(`${si('safety')} ${si('no_why')} Wear gloves.`)
  expect(reasonIn(decision, 'en')).toBe(decision.reason)
  expect(reasonIn({ reason: 'Older note' }, 'ta')).toBe('Older note')
})

test('only the AI’s notes in another language are translated', () => {
  const tip = 'ඊළඟට අත් සේදීම රූගත කරන්න.'
  const analysis = {
    quality: { lighting: 'ok', issues: ['Dark at 00:12'] }, matches: [{ criterion_id: 'M01.E1.PC1', evidence: 'Clear grip.' }],
    gaps: [], safety_flags: [], why_explanation: { present: false }, retake_advice: '', next_tip: tip, summary: 'Clear grip.',
  }
  expect(notesToTranslate(analysis, 'en')).toEqual([tip])
  expect(notesToTranslate(analysis, 'si')).toEqual(['Dark at 00:12', 'Clear grip.'])
  const out = mapNotes(analysis, (s) => `*${s}`)
  expect(out.matches[0]).toEqual({ criterion_id: 'M01.E1.PC1', evidence: '*Clear grip.' })
  expect(out.retake_advice).toBe('')
  expect(analysis.summary).toBe('Clear grip.')
})

test('languageOf, clock times and assessor errors', () => {
  expect(languageOf('පුවරුවේ "Main switch" එක')).toBe('si')
  expect(languageOf('ஒரு வேலை')).toBe('ta')
  expect(languageOf('4821')).toBe('en')
  expect(slotTime('2026-12-29T04:30:00.000Z')).toMatch(/^10:00 am$/i)
  expect(slotTime('2026-12-29T08:30:00.000Z', 'si')).toBe('ප.ව. 2:00')
  expect(slotTime('2026-12-29T04:30:00.000Z', 'ta')).toBe('மு.ப. 10:00')
  const e = Object.assign(new Error('This worker has not filled in their details yet.'), { code: 'join_first' })
  expect(deskError(e, 'si')).toBe(DESK_ERRORS.si.join_first)
  expect(deskError(e, 'en')).toBe(e.message)
})

test('the consent and privacy texts promise automatic deletion only while it is switched on', () => {
  const keep = CONSENT_TEXT.en.points.find((p) => p.id === 'keep').text
  const time = PRIVACY_TEXT.en.sections.find((s) => s.id === 'time').items.join(' ')
  for (const text of [keep, time]) expect(/Nothing is deleted automatically yet/.test(text)).toBe(!AUTO_DELETE_ON)
})
