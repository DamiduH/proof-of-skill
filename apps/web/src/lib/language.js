import { useState } from 'react'
import { LANGUAGES } from './languages'

// The language of pages outside the worker's profile: consent, the privacy policy and the delete page.
// Kept in this browser. Before anyone picks one, a phone set to Sinhala or Tamil decides; otherwise English,
// or Sinhala on the consent screen.
const KEY = 'bluetick.language'
const known = (lang) => LANGUAGES.some(([code]) => code === lang)

export function savedLanguage(otherwise = 'en') {
  try {
    const lang = localStorage.getItem(KEY)
    if (known(lang)) return lang
  } catch { /* storage is blocked */ }
  const phone = (globalThis.navigator?.language || '').slice(0, 2)
  return phone !== 'en' && known(phone) ? phone : otherwise
}

export function saveLanguage(lang) {
  try { localStorage.setItem(KEY, lang) } catch { /* still used until the page closes */ }
}

/** [language, choose] */
export function useLanguage() {
  const [lang, setLang] = useState(() => savedLanguage())
  return [lang, (next) => { setLang(next); saveLanguage(next) }]
}
