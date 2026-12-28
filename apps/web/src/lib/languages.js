// The app's three languages, and the helper that turns [English, Sinhala, Tamil] lines into one text per language.
export const LANGUAGES = [['si', 'සිංහල'], ['ta', 'தமிழ்'], ['en', 'English']]
const ORDER = ['en', 'si', 'ta']

const pick = (x, i) => (Array.isArray(x) ? x[i] : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, pick(v, i)])))
export const forEachLanguage = (lines) => Object.fromEntries(ORDER.map((lang, i) => [lang, pick(lines, i)]))
