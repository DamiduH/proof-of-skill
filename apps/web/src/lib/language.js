import { useState } from 'react'
import { LANGUAGES } from './languages'

// The language of pages outside the worker's profile: sign in, consent, the privacy policy and the delete page.
// Kept in this browser. Before anyone picks one, a phone set to Sinhala or Tamil decides; otherwise English.
const KEY = 'bluetick.language'
const known = (lang) => LANGUAGES.some(([code]) => code === lang)

export function savedLanguage() {
  try {
    const lang = localStorage.getItem(KEY)
    if (known(lang)) return lang
  } catch { /* storage is blocked */ }
  const phone = (globalThis.navigator?.language || '').slice(0, 2)
  return known(phone) ? phone : 'en'
}

export function saveLanguage(lang) {
  try { localStorage.setItem(KEY, lang) } catch { /* still used until the page closes */ }
}

/** [language, choose] */
export function useLanguage() {
  const [lang, setLang] = useState(savedLanguage)
  return [lang, (next) => { setLang(next); saveLanguage(next) }]
}
