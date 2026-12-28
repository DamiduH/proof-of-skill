// The app's three languages, and the helper that turns [English, Sinhala, Tamil] lines into one text per language.
export const LANGUAGES = [['si', 'සිංහල'], ['ta', 'தமிழ்'], ['en', 'English']]
const ORDER = ['en', 'si', 'ta']

const pick = (x, i) => (typeof x !== 'object' ? x : Array.isArray(x) ? x[i] : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, pick(v, i)])))
/** A list whose rows are each [English, Sinhala, Tamil], or an object of such lines, turned into one list per language. */
export const listOf = (rows) => ORDER.map((_, i) => rows.map((row) => pick(row, i)))
export const forEachLanguage = (lines) => Object.fromEntries(ORDER.map((lang, i) => [lang, pick(lines, i)]))
