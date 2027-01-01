import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DOCUMENTS } from '@pos/shared'
import { api } from '../lib/api'
import { candidateRef } from '../lib/assessor'
import Icon from '../components/Icon'

const ITEMS = { clip: 'Work clip', document: 'Document photo', face: 'Face photo from the NIC', 'test-video': 'Test video', answer: 'Spoken answer', details: 'Personal details' }
const when = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
const fromServer = async () => (await api('/admin/access-log')).entries

// /access-log, admins only (the server checks): which assessor or officer opened which worker's files.
// Workers are shown by ID, so reading the log doesn't reveal more about them. English only, like the officer pages.
// `load` is passed by the dev-only /preview/access-log.
export default function AccessLog({ load = fromServer }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const read = () => load().then(setRows).catch((e) => setError(e.message))
  useEffect(() => { read() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const q = query.trim().toLowerCase()
  const shown = (rows || []).filter((r) => !q || [r.byEmail, candidateRef(r.uid)].some((v) => v?.toLowerCase().includes(q)))

  return (
    <div className="desk as-shell">
      <header className="as-topbar">
        <img className="brand-logo" src="/logo.png" alt="bluetick" width={109} height={24} />
        <span className="as-crumb">Admin</span>
        <Link className="btn secondary sm" to="/" style={{ marginLeft: 'auto' }}><Icon name="home" size={16} />Worker home</Link>
      </header>
      <main className="as-main">
        <div className="as-head">
          <div>
            <p className="slot-kicker">Who opened workers’ files</p>
            <h1 className="as-title">Access log</h1>
          </div>
        </div>
        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
            <button type="button" className="btn secondary sm" onClick={() => { setError(''); read() }}>Try again</button>
          </div>
        )}
        <section className="as-card">
          <div className="as-tools">
            <label className="as-search">
              <Icon name="search" size={16} />
              <span className="sr-only">Search the log</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by email or worker ID" />
            </label>
          </div>
          {!rows ? (
            !error && <div className="as-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
          ) : shown.length ? (
            <div className="of-scroll">
              <table className="as-table log-table">
                <thead><tr><th>Opened</th><th>By</th><th>Role</th><th>Worker</th><th>What</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={`${r.by}|${r.role}|${r.uid}|${r.item}|${r.ref}|${r.at}`}>
                      <td>{when(r.at)}</td>
                      <td>{r.byEmail || r.by}</td>
                      <td>{r.role === 'officer' ? 'Officer' : 'Assessor'}</td>
                      <td className="as-ref">{candidateRef(r.uid)}</td>
                      <td>{DOCUMENTS[r.item === 'document' && r.ref]?.title.en || ITEMS[r.item]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="as-empty">
              <span className="icon-orb" aria-hidden="true"><Icon name="check" size={26} /></span>
              <h2>{q ? 'Nothing matches' : 'Nobody has opened anything yet'}</h2>
              <p className="muted small">{q ? 'Try another email or ID.' : 'Each video, photo or recording an assessor or officer opens appears here.'}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
