import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, signOut } from '../lib/auth'
import { myClips, submitAll } from '../lib/clips'
import { nextCriterion } from '../lib/coverage'
import { findCriterion, instructionFor, t } from '../lib/checklist'
import CoverageMeter from '../components/CoverageMeter'

export default function Home({ profile }) {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(null)
  const [error, setError] = useState('')
  const lang = profile.language || 'en'

  const load = () => myClips(user.uid).then(setClips).catch((e) => setError(e.message))
  useEffect(() => { load() }, [user.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!clips) return <main className="page">{error ? <p className="warn">{error}</p> : <p>Loading…</p>}</main>

  const next = nextCriterion(clips)
  const instr = next && instructionFor(next, lang)
  const rejected = clips.filter((c) => c.decision?.status === 'rejected')
  const drafts = clips.filter((c) => c.status === 'draft').length

  return (
    <main className="page">
      <header className="row">
        <h1>Proof of Skill</h1>
        <div className="row gap">
          {claims.app_role === 'assessor' && <Link to="/assessor">Assessor</Link>}
          <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </header>

      {rejected.map((c) => (
        <section key={c.docId} className="card warn-card">
          <h2>Please film again</h2>
          <p>{c.decision.workerMessage || c.decision.reason}</p>
          <Link className="btn" to={`/record?c=${encodeURIComponent(c.criterionId)}`}>Re-take</Link>
        </section>
      ))}

      {next ? (
        <section className="card next">
          <p className="muted small">
            Next · {next.unitId} {t(next.unitTitle, lang)}
          </p>
          <h2>{instr.show}</h2>
          <p>🗣 {instr.why}</p>
          <p className="muted small">About {next.seconds} seconds</p>
          <Link className="btn" to={`/record?c=${encodeURIComponent(next.id)}`}>Film this</Link>
        </section>
      ) : (
        <section className="card"><h2>All filmable criteria covered 🎉</h2></section>
      )}

      <CoverageMeter clips={clips} lang={lang} />

      <section className="card">
        <h2>Your clips ({clips.length})</h2>
        <ul className="list">
          {clips.slice(0, 10).map((c) => (
            <li key={c.docId}>
              <b>{c.criterionId}</b> {findCriterion(c.criterionId)?.text.slice(0, 60)}…{' '}
              <span className="muted small">{c.decision?.status || c.status}</span>
            </li>
          ))}
        </ul>
        <button
          className="btn"
          disabled={!drafts}
          onClick={() => submitAll(clips).then(load).catch((e) => setError(e.message))}
        >
          Send {drafts} clip(s) to assessor
        </button>
        <p className="muted small">Demo: this places your portfolio in our assessor queue. Real submission goes to VTA or NAITA.</p>
      </section>
      {error && <p className="warn">{error}</p>}
    </main>
  )
}
