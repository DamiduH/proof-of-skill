import { useState } from 'react'
import { Link } from 'react-router-dom'
import { signIn } from '../lib/auth'
import { firebaseConfigured } from '../lib/firebase'
import Icon from '../components/Icon'
import GoogleMark from '../components/GoogleMark'
import FilmingIllustration from '../components/FilmingIllustration'

// What trade workers told us in interviews. Shown around the phone on desktop only.
const QUOTES = [
  { text: 'This is the first time I’m hearing about RPL.', who: 'Returnee from Kurunegala, 10+ years in Dubai' },
  { text: 'I’ve wired half the houses in this village. But on paper I don’t exist.', who: 'Sunil, 45, self-employed' },
  { text: 'Every day I’m at the centre is a day I’m not earning.', who: 'Trade worker' },
  { text: 'The unit names are in English and I don’t know what half of them mean.', who: 'Trade worker' },
]

// Closing the Google window is a choice, not an error.
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']
const ERRORS = {
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'auth/network-request-failed': 'We couldn’t reach Google. Check your connection and try again.',
  'auth/operation-not-supported-in-this-environment': 'Open this page in Chrome (or Safari on iPhone) to sign in.',
  'auth/web-storage-unsupported': 'Open this page in Chrome (or Safari on iPhone) to sign in.',
  'auth/user-disabled': 'This account is closed. Please use another Google account.',
}

export default function SignIn() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function start() {
    setError('')
    setBusy(true)
    signIn()
      .catch((e) => {
        if (CANCELLED.includes(e.code)) return
        console.error('sign-in failed', e)
        setError(ERRORS[e.code] || 'We couldn’t sign you in. Please try again.')
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="glow">
      <main className="screen intro">
        <img className="brand-logo rise" src="/logo.png" alt="bluetick" width={127} height={28} />

        <div className="intro-head rise">
          <h1 className="intro-title">
            Your Skill
            <span className="accent">On record</span>
          </h1>
          <p className="intro-sub">Film your work. Build your NVQ evidence portfolio.</p>
          <p className="intro-langs">
            <span lang="si">ඔබේ වැඩ පෙන්වන්න</span>
            <span lang="ta">உங்கள் வேலையைக் காட்டுங்கள்</span>
          </p>
        </div>

        <div className="intro-visual rise">
          <FilmingIllustration />
          <ul className="intro-quotes" aria-label="What trade workers told us">
            {QUOTES.map((q, i) => (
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
              <div className="body small">{error}</div>
            </div>
          )}
          <button className="btn dark block cta start-btn" onClick={start} disabled={busy}>
            {busy ? (
              <><span className="spinner" aria-hidden="true" />Opening Google…</>
            ) : (
              <>
                {/* Phones: "Start my portfolio" with an arrow. Laptops: the Google button as before. */}
                <span className="lbl-phone">Start my portfolio</span>
                <span className="go lbl-phone" aria-hidden="true"><Icon name="arrow-right" size={20} strokeWidth={2.4} /></span>
                <span className="lbl-desk"><GoogleMark />Continue with Google</span>
              </>
            )}
          </button>
          <p className="signin-note"><GoogleMark />Signs in with Google · Free</p>
          <p className="fine">Pre-assessment only. The NVQ assessor makes the decision.</p>
          <Link className="link intro-policy" to="/privacy">Privacy policy</Link>
        </div>
      </main>
    </div>
  )
}
