import { useState } from 'react'
import { signIn } from '../lib/auth'
import { firebaseConfigured } from '../lib/firebase'

export default function SignIn() {
  const [error, setError] = useState('')
  return (
    <main className="page center">
      <h1>Proof of Skill</h1>
      <p className="lead">Film your work. Build your NVQ evidence portfolio.</p>
      <p className="muted">ඔබේ වැඩ පෙන්වන්න · உங்கள் வேலையைக் காட்டுங்கள்</p>
      {!firebaseConfigured && <p className="warn">Firebase is not configured. Copy apps/web/.env.example to apps/web/.env.local and fill it in.</p>}
      <button className="btn" onClick={() => signIn().catch((e) => setError(e.message))}>
        Sign in with Google
      </button>
      {error && <p className="warn">{error}</p>}
      <p className="muted small">Pre-assessment only. The NVQ assessor makes the decision.</p>
    </main>
  )
}
