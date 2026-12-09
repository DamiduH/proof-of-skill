import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, signOut } from '../lib/auth'
import { myClips, submitAll } from '../lib/clips'
import { nextCriterion } from '../lib/coverage'
import { findCriterion, instructionFor, setActiveTrade, t } from '../lib/checklist'
import { itemDecision, openRetakes, RETAKE_UI, retakeHeading, reviewItems, rollup } from '../lib/review'
import CoverageMeter from '../components/CoverageMeter'
import { devUploadEnabled } from '../lib/integrity'

export default function Home({ profile }) {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(null)
  const [error, setError] = useState('')
  const lang = profile.language || 'en'
  setActiveTrade(profile.trade) // coverage, next prompt and the meter follow this worker's trade

  const load = () => myClips(user.uid).then(setClips).catch((e) => setError(e.message))
  useEffect(() => { load() }, [user.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!clips) return <main className="page">{error ? <p className="warn">{error}</p> : <p>Loading…</p>}</main>

  const next = nextCriterion(clips)
  const instr = next && instructionFor(next, lang)
  const retakes = openRetakes(clips)
  const hasApproved = clips.some((c) => reviewItems(c).some((i) => itemDecision(c, i.criterionId)?.status === 'approved'))
  const drafts = clips.filter((c) => c.status === 'draft').length

  return (
    <main className="page">
      <header className="row">
        <h1>Proof of Skill</h1>
        <div className="row gap">
          {devUploadEnabled() && <Link to="/demo">Demo</Link>}
          {claims.app_role === 'assessor' && <Link to="/assessor">Assessor</Link>}
          <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </header>

      {retakes.map((r) => (
        <section key={r.criterionId} className="card warn-card">
          <p className="muted small">{t(RETAKE_UI.title, lang)} · {r.criterionId}</p>
          <h2>{retakeHeading(r.criterion, lang)}</h2>
          <p className="small muted">{t(RETAKE_UI.from, lang)}:</p>
          <p lang={r.decision.workerLanguage || lang}>{r.decision.workerMessage || r.decision.reason}</p>
          <Link className="btn" to={`/record?c=${encodeURIComponent(r.criterionId)}`}>{t(RETAKE_UI.button, lang)}</Link>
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
              <span className="muted small">{c.decision ? rollup(c) : c.status}</span>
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
        {hasApproved && (
          <p><Link to={`/export/${user.uid}`}>Download my approved evidence (PDF)</Link></p>
        )}
        <p className="muted small">Demo: this places your portfolio in our assessor queue. Real submission goes to VTA or NAITA.</p>
      </section>
      {error && <p className="warn">{error}</p>}
    </main>
  )
}
