import { useEffect, useState } from 'react'
import { languageOf, MAX_NOTE_LENGTH, MAX_NOTES } from '@pos/shared'
import { translateNotes } from './gemini'

// Gemini writes a clip's notes in English, and the worker's advice and tip in the worker's language.
// An assessor reads all of them in the language of the desk. The stored analysis is never changed.
const isText = (s) => typeof s === 'string' && s.trim().length > 0

/** A copy of the analysis with every free-text note passed through `fn`. */
export function mapNotes(analysis, fn) {
  const one = (s) => (isText(s) ? fn(s) : s)
  const each = (list, key) => list?.map((x) => ({ ...x, [key]: one(x[key]) }))
  const { quality, why_explanation: why } = analysis
  return {
    ...analysis,
    quality: quality && { ...quality, issues: quality.issues?.map(one) },
    matches: each(analysis.matches, 'evidence'),
    gaps: each(analysis.gaps, 'missing'),
    safety_flags: each(analysis.safety_flags, 'note'),
    manipulation_flags: each(analysis.manipulation_flags, 'note'),
    why_explanation: why && { ...why, summary: one(why.summary) },
    retake_advice: one(analysis.retake_advice),
    next_tip: one(analysis.next_tip),
    summary: one(analysis.summary),
  }
}

/** The notes that are not in `lang` yet, each once. */
export function notesToTranslate(analysis, lang) {
  const found = new Set()
  mapNotes(analysis, (s) => { if (languageOf(s) !== lang) found.add(s); return s })
  return [...found].filter((s) => s.length <= MAX_NOTE_LENGTH).slice(0, MAX_NOTES)
}

const cache = new Map() // `${docId}:${lang}` -> promise of Map(original -> translation), or null when it failed

function translated(docId, analysis, lang) {
  const key = `${docId}:${lang}`
  if (!cache.has(key)) {
    const texts = notesToTranslate(analysis, lang)
    cache.set(key, translateNotes({ texts, language: lang }).then((out) => {
      if (!out) cache.delete(key) // opening the clip again tries again
      return out && new Map(texts.map((s, i) => [s, out[i]]))
    }))
  }
  return cache.get(key)
}

/** { analysis, state } for one clip. state: '' | 'translating' | 'translated' | 'notTranslated' (lib/deskText.js, `review`). */
export function useAnalysisIn(clip, lang) {
  const [done, setDone] = useState({ key: '', notes: null })
  const analysis = clip?.analysis
  const needed = Boolean(lang && analysis && notesToTranslate(analysis, lang).length)
  const key = needed ? `${clip.docId}:${lang}` : ''
  useEffect(() => {
    if (!key) return
    let active = true
    translated(clip.docId, analysis, lang).then((notes) => { if (active) setDone({ key, notes }) })
    return () => { active = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!needed) return { analysis, state: '' }
  if (done.key !== key) return { analysis, state: 'translating' }
  if (!done.notes) return { analysis, state: 'notTranslated' }
  return { analysis: mapNotes(analysis, (s) => done.notes.get(s) || s), state: 'translated' }
}
