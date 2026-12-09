import { useState } from 'react'
import { signIn } from '../lib/auth'
import { firebaseConfigured } from '../lib/firebase'
import Icon from '../components/Icon'

export default function SignIn() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function start() {
    setError('')
    setBusy(true)
    signIn()
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false))
  }

  return (
    <div className="glow">
      <main className="screen">
        <div className="brandmark">
          <span className="mark"><Icon name="check" size={18} strokeWidth={3} /></span>
          Proof of Skill
        </div>

        <div className="stack" style={{ marginTop: 'var(--space-16)' }}>
          <span className="icon-tile brand" style={{ width: 64, height: 64, borderRadius: 20 }}>
            <Icon name="video" size={30} />
          </span>
          <h1 style={{ fontSize: 'var(--text-3xl)' }}>Your skill,<br />on record.</h1>
          <p className="lead">Film your work. Build your NVQ evidence portfolio.</p>
          <div className="stack-sm">
            <p className="muted" lang="si">ඔබේ වැඩ පෙන්වන්න</p>
            <p className="muted" lang="ta">உங்கள் வேலையைக் காட்டுங்கள்</p>
          </div>
        </div>

        <div className="bottom stack-sm">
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
          <button className="btn dark lg block" onClick={start} disabled={busy}>
            {busy ? <span className="spinner" aria-hidden /> : null}
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <p className="xsmall muted" style={{ textAlign: 'center' }}>
            Pre-assessment only. The NVQ assessor makes the decision.
          </p>
        </div>
      </main>
    </div>
  )
}
