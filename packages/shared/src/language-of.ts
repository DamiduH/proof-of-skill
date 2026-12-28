import type { Lang } from './types.ts'

const SCRIPT: [Lang, RegExp][] = [['en', /[A-Za-z]/g], ['si', /[\u0D80-\u0DFF]/g], ['ta', /[\u0B80-\u0BFF]/g]]

/**
 * The language most of a text is written in. A quoted word or a unit code doesn't change the answer.
 * Sinhala and Tamil letters count twice: they carry whole syllables, and electricians mix in English words.
 */
export function languageOf(text: string): Lang {
  let best: Lang = 'en'
  let most = 0
  for (const [lang, letters] of SCRIPT) {
    const n = (text.match(letters)?.length || 0) * (lang === 'en' ? 1 : 2)
    if (n > most) [best, most] = [lang, n]
  }
  return best
}
