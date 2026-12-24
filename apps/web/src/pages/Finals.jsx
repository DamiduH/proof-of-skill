import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar } from '../lib/assessor'
import { checklistFor } from '../lib/checklist'
import { finalsClient, slotDay, slotTime } from '../lib/rpl'
import Icon from '../components/Icon'

const STATE = {
  booked: ['info', 'Booked'], marking: ['info', 'Marking'], differ: ['warning', 'Marks differ'],
  competent: ['approved', 'Competent'], 'not-yet': ['warning', 'Not yet competent'],
}

export function AssessorOnly() {
  return (
    <main className="page stack">
      <div className="topbar"><Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link></div>
      <div className="banner danger" role="alert"><Icon name="alert" size={20} /><div className="body"><strong>Assessor access only</strong></div></div>
    </main>
  )
}

// Assessors: every booked final assessment. A row opens /finals/:id.
// `preview` (dev-only /preview/finals): { linkFor, back }, with a sample `client`.
export default function Finals({ client = finalsClient, preview = null }) {
  const { claims } = useAuth()
  const nav = useNavigate()
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [finals, setFinals] = useState(null)
  const [error, setError] = useState('')
  const linkFor = preview?.linkFor || ((id) => `/finals/${id}`)
  const load = () => client.list().then(setFinals).catch((e) => setError(e.message))
  useEffect(() => { if (isAssessor) load() }, [isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!isAssessor) return <AssessorOnly />

  return (
    <div className="desk as-shell">
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/assessor'} aria-label="Back to candidates"><Icon name="chevron-left" size={18} /></Link>
        <span className="as-crumb">Assessor desk</span>
        <span className="pill pill-neutral no-dot" style={{ marginLeft: 'auto' }}>Simulation</span>
      </header>
      <main className="as-main">
        <div className="as-head"><div><p className="slot-kicker">Two assessors, separate marks</p><h1 className="as-title">Final assessments</h1></div></div>
        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} /><div className="body small">{error}</div>
            <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>Try again</button>
          </div>
        )}
        <section className="as-card">
          {!finals ? (
            !error && <div className="as-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
          ) : finals.length ? (
            <div className="of-scroll">
              <table className="as-table of-table">
                <thead><tr><th>Candidate</th><th>Trade</th><th>Time</th><th>Assessors</th><th>You</th><th>Status</th><th aria-label="Open" /></tr></thead>
                <tbody>
                  {finals.map((f) => {
                    const [pill, text] = STATE[f.outcome || f.state]
                    return (
                      <tr key={f.id} onClick={() => nav(linkFor(f.id))}>
                        <td><Link className="as-person" to={linkFor(f.id)} onClick={(e) => e.stopPropagation()}><span className="as-avatar" aria-hidden="true">{firstChar(f.fullName)}</span><span className="name">{f.fullName}</span></Link></td>
                        <td>{t(checklistFor(f.trade).trade.name, 'en')}</td>
                        <td>{slotDay(f.slot)}, {slotTime(f.slot)}</td>
                        <td>{f.seatsTaken} of 2 joined</td>
                        <td className="muted">{f.sent ? 'Marks sent' : f.mine ? 'Joined' : '–'}</td>
                        <td><span className={`pill pill-${pill}`}>{text}</span></td>
                        <td className="as-chev"><Icon name="chevron-right" size={18} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="as-empty">
              <span className="icon-orb" aria-hidden="true"><Icon name="clock" size={26} /></span>
              <h2>No finals booked yet</h2>
              <p className="muted small">Workers can book after their documents, knowledge test and portfolio are approved.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
