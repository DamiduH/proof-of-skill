import { useState } from 'react'
import { LANGUAGES } from './languages'

// The language of the assessor's pages. Kept in this browser, apart from the worker language in their
// profile: an assessor may have no worker profile, and may want another language for each.
const KEY = 'bluetick.desk-language'
const known = (lang) => LANGUAGES.some(([code]) => code === lang)

export function savedDeskLanguage() {
  try {
    const lang = localStorage.getItem(KEY)
    return known(lang) ? lang : null
  } catch {
    return null // storage is blocked: ask on each visit
  }
}

/** [language or null when not chosen yet, choose] */
export function useDeskLanguage() {
  const [lang, setLang] = useState(savedDeskLanguage)
  const choose = (next) => {
    setLang(next)
    try { localStorage.setItem(KEY, next) } catch { /* still used until the page closes */ }
  }
  return [lang, choose]
}
