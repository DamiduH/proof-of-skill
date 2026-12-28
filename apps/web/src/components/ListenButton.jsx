import { useEffect, useRef, useState } from 'react'
import { apiEnabled, speakTask } from '../lib/api'
import { workText } from '../lib/workText'
import Icon from './Icon'

const LABEL = { en: 'Listen', si: 'අහන්න', ta: 'கேளுங்கள்' }
const urls = new Map() // criterionId:lang -> object URL, so a replay doesn't call the server again

// Reads the task's instructions aloud (Gemini TTS through the API), for workers who read slowly.
export default function ListenButton({ criterionId, lang }) {
  const [state, setState] = useState('idle') // idle | loading | playing | error
  const audioRef = useRef(null)

  useEffect(() => () => audioRef.current?.pause(), [])
  if (!apiEnabled) return null

  async function listen() {
    if (state === 'playing') {
      audioRef.current?.pause()
      setState('idle')
      return
    }
    const key = `${criterionId}:${lang}`
    try {
      setState('loading')
      if (!urls.has(key)) urls.set(key, await speakTask(criterionId, lang))
      const audio = audioRef.current || (audioRef.current = new Audio())
      audio.src = urls.get(key)
      audio.onended = () => setState('idle')
      await audio.play()
      setState('playing')
    } catch {
      setState('error')
    }
  }

  return (
    <button type="button" className="btn secondary sm listen-btn" onClick={listen} disabled={state === 'loading'} aria-live="polite">
      {state === 'loading' ? <span className="spinner" aria-hidden="true" /> : <Icon name={state === 'playing' ? 'close' : 'volume'} size={18} />}
      <span lang={lang}>{state === 'error' ? workText(lang).common.tryAgain : LABEL[lang] || LABEL.en}</span>
    </button>
  )
}
