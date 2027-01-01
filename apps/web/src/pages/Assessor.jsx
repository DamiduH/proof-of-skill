import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiEnabled } from '../lib/api'
import { allSubmittedClips, getProfile } from '../lib/clips'
import { TRADES, checklistFor, t } from '../lib/checklist'
import { candidateRef, firstChar, fmtDay, itemCounts, tsMillis } from '../lib/assessor'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import { workText } from '../lib/workText'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import Icon from '../components/Icon'

// Assessor home: every worker who has sent clips, as one table with the totals on top.
// A row opens that candidate's review page (/assessor/:uid).
// `preview` (dev-only /preview/assessor*): { clips, profiles, linkFor }. Nothing is loaded or saved.
export default function Assessor({ preview = null }) {
  const { claims } = useAuth()
  const nav = useNavigate()
  const [lang, chooseLang] = useDeskLanguage()
  const x = deskText(lang)
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [clips, setClips] = useState(preview?.clips || null)
  const [profiles, setProfiles] = useState(preview?.profiles || {})
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('pending') // 'pending' | 'all'
  const [error, setError] = useState('')
  const linkFor = preview?.linkFor || ((uid) => `/assessor/${uid}`)

  const load = () => allSubmittedClips().then(setClips).catch((e) => setError(e))
  useEffect(() => {
    if (!preview && isAssessor) load()
  }, [isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    const byUid = new Map()
    for (const c of clips || []) {
      if (!byUid.has(c.uid)) byUid.set(c.uid, [])
      byUid.get(c.uid).push(c)
    }
    return [...byUid].map(([uid, list]) => {
      const p = profiles[uid]
      return {
        uid,
        name: p?.name || uid.slice(0, 8),
        profile: p,
        clips: list.length,
        last: Math.max(...list.map((c) => tsMillis(c.submittedAt) || tsMillis(c.recordedAt))),
        ...itemCounts(list),
      }
    }).sort((a, b) => (b.pending > 0) - (a.pending > 0) || b.last - a.last)
  }, [clips, profiles])

  useEffect(() => {
    if (preview) return
    rows.forEach(({ uid }) => {
      if (profiles[uid] !== undefined) return
      getProfile(uid)
        .then((p) => setProfiles((all) => ({ ...all, [uid]: p })))
        .catch(() => setProfiles((all) => ({ ...all, [uid]: null })))
    })
  }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = rows.filter((r) => {
    const q = query.trim().toLowerCase()
    if (filter === 'pending' && !r.pending) return false
    if (q && !r.name.toLowerCase().includes(q) && !candidateRef(r.uid).toLowerCase().includes(q)) return false
    return true
  })
  const total = rows.reduce((n, r) => ({ pending: n.pending + r.pending, approved: n.approved + r.approved, rejected: n.rejected + r.rejected }), { pending: 0, approved: 0, rejected: 0 })

  if (!isAssessor) {
    return (
      <main className="page stack">
        <div className="topbar">
          <Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link>
        </div>
        <div className="banner danger" role="alert">
          <Icon name="alert" size={20} />
          <div className="body">
            <strong>{x.onlyAssessors}</strong>
            <span className="small">{x.grant} <code>scripts/set-claims.mjs --assessor &lt;email&gt;</code></span>
          </div>
        </div>
      </main>
    )
  }

  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  return (
    <div className="desk as-shell" lang={lang}>
      <header className="as-topbar">
        <img className="brand-logo" src="/logo.png" alt="bluetick" width={109} height={24} />
        <span className="as-crumb">{x.desk.title}</span>
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
        {(preview || apiEnabled) && <Link className="btn secondary sm" to={preview ? '/preview/tests' : '/tests'}><Icon name="mic" size={16} />{x.tests.title}</Link>}
        {(preview || apiEnabled) && <Link className="btn secondary sm" to={preview ? '/preview/finals' : '/finals'}><Icon name="users" size={16} />{x.desk.finals}</Link>}
        <Link className="btn secondary sm" to="/"><Icon name="home" size={16} />{x.desk.workerHome}</Link>
      </header>

      <main className="as-main">
        <div className="as-head">
          <div>
            <p className="slot-kicker">{TRADES.map((tr) => t(checklistFor(tr.id).trade.name, lang)).join(' · ')} · {workText(lang).common.level(checklistFor(TRADES[0].id).trade.nvq_level)}</p>
            <h1 className="as-title">{x.desk.workers}</h1>
          </div>
        </div>

        {error && (
          <div className="banner danger" role="alert"><Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div></div>
        )}

        <div className="as-metrics">
          <Metric label={x.status.pending} value={total.pending} tone="brand" hint={x.desk.toReviewHint} />
          <Metric label={x.status.approved} value={total.approved} tone="success" hint={x.desk.approvedHint} />
          <Metric label={x.status.rejected} value={total.rejected} tone="warning" hint={x.desk.sentBackHint} />
          <Metric label={x.desk.workers} value={rows.length} hint={x.desk.workersHint} />
        </div>

        <section className="as-card">
          <div className="as-tools">
            <label className="as-search">
              <Icon name="search" size={16} />
              <span className="sr-only">{x.desk.search}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={x.desk.searchHint} />
            </label>
            <div className="segmented sm" role="group" aria-label={x.desk.filter}>
              <button type="button" aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')}>{x.status.pending}</button>
              <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{x.desk.all}</button>
            </div>
          </div>

          {!clips ? (
            <div className="as-loading" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}
            </div>
          ) : shown.length ? (
            <div className="of-scroll">
              <table className="as-table">
                <thead>
                  <tr>
                    <th>{x.desk.worker}</th>
                    <th>{x.desk.id}</th>
                    <th>{x.language}</th>
                    <th className="num">{x.desk.experience}</th>
                    <th className="num">{x.desk.clips}</th>
                    <th className="num">{x.status.pending}</th>
                    <th className="num">{x.status.approved}</th>
                    <th className="num">{x.status.rejected}</th>
                    <th>{x.desk.lastSent}</th>
                    <th aria-label={x.open} />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.uid} onClick={() => nav(linkFor(r.uid))}>
                      <td>
                        <Link className="as-person" to={linkFor(r.uid)} onClick={(e) => e.stopPropagation()}>
                          <span className="as-avatar" aria-hidden="true">{firstChar(r.name)}</span>
                          <span className="name">{r.name}</span>
                        </Link>
                      </td>
                      <td className="as-ref">{candidateRef(r.uid)}</td>
                      <td>{x.languages[r.profile?.language] || '–'}</td>
                      <td className="num">{r.profile?.yearsExperience != null ? x.desk.years(r.profile.yearsExperience) : '–'}</td>
                      <td className="num">{r.clips}</td>
                      <td className="num">{r.pending ? <span className="as-count brand">{r.pending}</span> : <span className="muted">0</span>}</td>
                      <td className="num">{r.approved}</td>
                      <td className="num">{r.rejected}</td>
                      <td className="muted">{fmtDay(r.last, lang)}</td>
                      <td className="as-chev"><Icon name="chevron-right" size={18} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="as-empty">
              <span className="icon-orb" aria-hidden="true"><Icon name="users" size={26} /></span>
              <h2>{rows.length ? x.desk.nobody : x.desk.noClips}</h2>
              <p className="muted small">
                {rows.length ? x.desk.nobodyText : x.desk.noClipsText}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function Metric({ label, value, hint, tone = '' }) {
  return (
    <div className={`as-metric ${tone}`}>
      <span className="label">{label}</span>
      <b className="value">{value}</b>
      <span className="hint">{hint}</span>
    </div>
  )
}
