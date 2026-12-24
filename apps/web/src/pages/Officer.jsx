import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { checklistFor } from '../lib/checklist'
import { candidateRef, firstChar, fmtDay } from '../lib/assessor'
import { officerClient } from '../lib/rpl'
import Icon from '../components/Icon'

const TEST_TEXT = { none: 'Not taken', waiting: 'To check', approved: 'Approved', again: 'Sent back' }
const TEST_PILL = { none: 'missing', waiting: 'info', approved: 'approved', again: 'warning' }
const waiting = (r) => r.documentsWaiting + (r.test === 'waiting' ? 1 : 0)

/** Shown when the signed-in account is not an officer. */
export function OfficerOnly() {
  return (
    <main className="page stack">
      <div className="topbar">
        <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
      </div>
      <div className="banner danger" role="alert">
        <Icon name="alert" size={20} />
        <div className="body">
          <strong>TVEC officer access only</strong>
          <span className="small">An admin can give your account access.</span>
        </div>
      </div>
    </main>
  )
}

// TVEC officer home: everyone who joined, with what waits for a decision. A row opens /officer/:uid.
// `preview` (dev-only /preview/officer): { linkFor }, with a sample `client`.
export default function Officer({ client = officerClient, preview = null }) {
  const { claims } = useAuth()
  const nav = useNavigate()
  const isOfficer = Boolean(preview) || claims.tvec_officer === true
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('waiting') // 'waiting' | 'all'
  const linkFor = preview?.linkFor || ((uid) => `/officer/${uid}`)

  const load = () => client.list().then(setRows).catch((e) => setError(e.message))
  useEffect(() => { if (isOfficer) load() }, [isOfficer]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOfficer) return <OfficerOnly />

  const all = rows || []
  const q = query.trim().toLowerCase()
  const shown = all.filter((r) => (filter === 'all' || waiting(r) > 0) && (!q || r.fullName.toLowerCase().includes(q) || candidateRef(r.uid).toLowerCase().includes(q)))
  const documents = all.reduce((n, r) => n + r.documentsWaiting, 0)
  const tests = all.filter((r) => r.test === 'waiting').length

  return (
    <div className="desk as-shell">
      <header className="as-topbar">
        <img className="brand-logo" src="/logo.png" alt="bluetick" width={109} height={24} />
        <span className="as-crumb">TVEC officer</span>
        <span className="pill pill-neutral no-dot">Simulation</span>
        <Link className="btn secondary sm" to="/" style={{ marginLeft: 'auto' }}><Icon name="home" size={16} />Worker home</Link>
      </header>

      <main className="as-main">
        <div className="as-head">
          <div>
            <p className="slot-kicker">Documents and knowledge tests</p>
            <h1 className="as-title">Applications</h1>
          </div>
        </div>

        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
            <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>Try again</button>
          </div>
        )}

        <div className="as-metrics">
          <Metric label="Documents to check" value={documents} tone="brand" />
          <Metric label="Tests to check" value={tests} tone="brand" />
          <Metric label="Applications" value={all.length} />
        </div>

        <section className="as-card">
          <div className="as-tools">
            <label className="as-search">
              <Icon name="search" size={16} />
              <span className="sr-only">Search applications</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or ID" />
            </label>
            <div className="segmented sm" role="group" aria-label="Filter applications">
              <button type="button" aria-pressed={filter === 'waiting'} onClick={() => setFilter('waiting')}>To check</button>
              <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
            </div>
          </div>

          {!rows ? (
            !error && <div className="as-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
          ) : shown.length ? (
            <div className="of-scroll">
              <table className="as-table of-table">
                <thead>
                  <tr>
                    <th>Worker</th>
                    <th>ID</th>
                    <th>Trade</th>
                    <th>District</th>
                    <th>Route</th>
                    <th className="num">Documents to check</th>
                    <th className="num">Still to come</th>
                    <th>Knowledge test</th>
                    <th>Joined or changed</th>
                    <th aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.uid} onClick={() => nav(linkFor(r.uid))}>
                      <td>
                        <Link className="as-person" to={linkFor(r.uid)} onClick={(e) => e.stopPropagation()}>
                          <span className="as-avatar" aria-hidden="true">{firstChar(r.fullName)}</span>
                          <span className="name">{r.fullName}</span>
                        </Link>
                      </td>
                      <td className="as-ref">{candidateRef(r.uid)}</td>
                      <td>{t(checklistFor(r.trade).trade.name, 'en')}</td>
                      <td>{r.district}</td>
                      <td>{r.level ? `NVQ ${r.level}` : 'Not open yet'}</td>
                      <td className="num">{r.documentsWaiting ? <span className="as-count brand">{r.documentsWaiting}</span> : <span className="muted">0</span>}</td>
                      <td className="num">{r.documentsMissing || <span className="muted">0</span>}</td>
                      <td><span className={`pill pill-${TEST_PILL[r.test]}`}>{TEST_TEXT[r.test]}</span></td>
                      <td className="muted">{fmtDay(r.updatedAt)}</td>
                      <td className="as-chev"><Icon name="chevron-right" size={18} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="as-empty">
              <span className="icon-orb" aria-hidden="true"><Icon name={all.length ? 'check' : 'users'} size={26} /></span>
              <h2>{!all.length ? 'Nobody has joined yet' : q ? 'Nobody matches' : 'Nothing to check'}</h2>
              <p className="muted small">{!all.length ? 'Workers appear here after they fill in their details.' : 'Choose All to see every application.'}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function Metric({ label, value, tone = '' }) {
  return <div className={`as-metric ${tone}`}><span className="label">{label}</span><b className="value">{value}</b></div>
}
