import { useState } from 'react'
import { Link } from 'react-router-dom'
import { signIn } from '../lib/auth'
import { accountText } from '../lib/accountText'
import { firebaseConfigured } from '../lib/firebase'
import { useLanguage } from '../lib/language'
import Icon from '../components/Icon'
import GoogleMark from '../components/GoogleMark'
import FilmingIllustration from '../components/FilmingIllustration'
import LanguageSwitch from '../components/LanguageSwitch'

/** Closing the Google window is a choice, not a failure. */
const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']

export default function SignIn() {
  const [lang, chooseLanguage] = useLanguage()
  const text = accountText(lang)
  const x = text.signIn
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function start() {
    setError('')
    setBusy(true)
    signIn()
      .catch((e) => {
        if (CLOSED.includes(e.code)) return
        console.error('sign-in failed', e)
        setError(e.code === 'auth/popup-blocked' ? 'popupBlocked' : 'failed')
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="glow">
      <main className="screen intro" lang={lang}>
        <img className="brand-logo rise" src="/logo.png" alt="bluetick" width={127} height={28} />

        <div className="intro-head rise">
          <h1 className="intro-title">
            {x.title[0]}
            <span className="accent">{x.title[1]}</span>
          </h1>
          <p className="intro-sub">{x.lead}</p>
          <LanguageSwitch small lang={lang} onChange={chooseLanguage} />
        </div>

        <div className="intro-visual rise">
          <FilmingIllustration say={x.say} prompt={x.prompt} />
          <ul className="intro-quotes" aria-label={x.quotesLabel}>
            {x.quotes.map((q, i) => (
              <li key={i} className={`intro-quote q${i + 1}`}>
                <p>“{q.text}”</p>
                <span>{q.who}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bottom stack-sm rise">
          {!firebaseConfigured && (
            <div className="banner danger" role="alert">
              <Icon name="alert" size={20} />
              <div className="body small">Firebase is not configured. Copy apps/web/.env.example to apps/web/.env.local and fill it in.</div>
            </div>
          )}
          {error && (
            <div className="banner danger" role="alert">
              <Icon name="alert" size={20} />
              <div className="body small">{x[error]}</div>
            </div>
          )}
          <button className="btn dark block cta start-btn" onClick={start} disabled={busy}>
            {busy ? (
              <><span className="spinner" aria-hidden="true" />{x.opening}</>
            ) : (
              <>
                {/* Phones: "Start my portfolio" with an arrow. Laptops: the Google button as before. */}
                <span className="lbl-phone">{x.start}</span>
                <span className="go lbl-phone" aria-hidden="true"><Icon name="arrow-right" size={20} strokeWidth={2.4} /></span>
                <span className="lbl-desk"><GoogleMark />{x.google}</span>
              </>
            )}
          </button>
          <p className="signin-note"><GoogleMark />{x.free}</p>
          <p className="fine">{x.fine}</p>
          <Link className="link intro-policy" to="/privacy">{text.links.policy}</Link>
        </div>
      </main>
    </div>
  )
}
