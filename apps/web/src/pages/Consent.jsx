import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CONSENT_TEXT } from '@pos/shared/consent'
import { signOut, useAuth } from '../lib/auth'
import { saveConsent } from '../lib/consent'
import { saveLanguage, usePageLanguage } from '../lib/language'
import { accountText } from '../lib/accountText'
import Icon from '../components/Icon'
import LanguageSwitch from '../components/LanguageSwitch'

const ICONS = { record: 'video', details: 'doc', ai: 'sparkle', person: 'user', keep: 'clock', choice: 'retake' }

// Shown right after sign-in, before any personal details, until the worker agrees to the current text
// (packages/shared/src/consent.ts). `preview` (dev-only /preview/consent): nothing is saved.
export default function Consent({ language = 'en', onAgreed, preview = false }) {
  const { user } = useAuth()
  const [lang, setLang] = useState(CONSENT_TEXT[language] ? language : 'en')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  usePageLanguage(lang)
  const text = CONSENT_TEXT[lang]
  const links = accountText(lang).links
  const choose = (next) => { setLang(next); saveLanguage(next) }

  async function agree() {
    if (preview) return
    setSaving(true)
    setFailed(false)
    try {
      await saveConsent(user.uid, lang)
      onAgreed(lang)
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }

  return (
    <main className="wash">
      <div className="page rec-brief consent cascade" lang={lang}>
        <header>
          <h1 className="rec-title">{text.title}</h1>
          <p className="page-lead">{text.lead}</p>
        </header>

        <LanguageSwitch lang={lang} onChange={choose} />

        <ul className="rec-steps">
          {text.points.map((p) => (
            <li key={p.id}>
              <span className="ic"><Icon name={ICONS[p.id]} size={20} /></span>
              <span className="body">
                <span className="label">{p.label}</span>
                <span className="text">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>

        {/* The linked pages open in the language shown here. */}
        <Link className="link consent-policy" to="/privacy" onClick={() => saveLanguage(lang)}>{links.readPolicy}</Link>

        <p className="consent-statement">{text.statement}</p>

        {failed && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body small">{text.failed}</div>
          </div>
        )}

        {/* Not pinned to the screen like other main buttons: it comes after what the worker agrees to. */}
        <button type="button" className="btn dark block cta" onClick={agree} disabled={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? text.saving : text.agree}
        </button>
        <button type="button" className="link" onClick={() => !preview && signOut()}>{text.decline}</button>
        <Link className="link" to="/delete-my-data" onClick={() => saveLanguage(lang)}>{links.deleteData}</Link>
      </div>
    </main>
  )
}
