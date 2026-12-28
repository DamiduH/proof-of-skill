import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar } from '../lib/assessor'
import { checklistFor } from '../lib/checklist'
import { finalsClient, slotDay, slotTime } from '../lib/rpl'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import Icon from '../components/Icon'

const PILL = { booked: 'info', marking: 'info', differ: 'warning', competent: 'approved', 'not-yet': 'warning' }

export function AssessorOnly({ lang }) {
  const x = deskText(lang)
  return (
    <main className="page stack">
      <div className="topbar"><Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link></div>
      <div className="banner danger" role="alert"><Icon name="alert" size={20} /><div className="body"><strong>{x.onlyAssessors}</strong></div></div>
    </main>
  )
}

// Assessors: every booked final assessment. A row opens /finals/:id.
// `preview` (dev-only /preview/finals): { linkFor, back }, with a sample `client`.
export default function Finals({ client = finalsClient, preview = null }) {
  const { claims } = useAuth()
  const nav = useNavigate()
  const [lang, chooseLang] = useDeskLanguage()
  const x = deskText(lang)
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [finals, setFinals] = useState(null)
  const [error, setError] = useState('')
  const linkFor = preview?.linkFor || ((id) => `/finals/${id}`)
  const load = () => client.list().then(setFinals).catch((e) => setError(e))
  useEffect(() => { if (isAssessor) load() }, [isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!isAssessor) return <AssessorOnly lang={lang} />
  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  return (
    <div className="desk as-shell" lang={lang}>
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/assessor'} aria-label={x.review.back}><Icon name="chevron-left" size={18} /></Link>
        <span className="as-crumb">{x.desk.title}</span>
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
        <span className="pill pill-neutral no-dot">{x.simulation}</span>
      </header>
      <main className="as-main">
        <div className="as-head"><div><p className="slot-kicker">{x.finals.two}</p><h1 className="as-title">{x.desk.finals}</h1></div></div>
        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div>
            <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>{x.tryAgain}</button>
          </div>
        )}
        <section className="as-card">
          {!finals ? (
            !error && <div className="as-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
          ) : finals.length ? (
            <div className="of-scroll">
              <table className="as-table of-table">
                <thead><tr><th>{x.desk.worker}</th><th>{x.finals.trade}</th><th>{x.finals.time}</th><th>{x.finals.assessors}</th><th>{x.finals.you}</th><th>{x.finals.status}</th><th aria-label={x.open} /></tr></thead>
                <tbody>
                  {finals.map((f) => {
                    const state = f.outcome || f.state
                    return (
                      <tr key={f.id} onClick={() => nav(linkFor(f.id))}>
                        <td><Link className="as-person" to={linkFor(f.id)} onClick={(e) => e.stopPropagation()}><span className="as-avatar" aria-hidden="true">{firstChar(f.fullName)}</span><span className="name">{f.fullName}</span></Link></td>
                        <td>{t(checklistFor(f.trade).trade.name, lang)}</td>
                        <td>{slotDay(f.slot, lang)}, {slotTime(f.slot, lang)}</td>
                        <td>{x.finals.joinedCount(f.seatsTaken)}</td>
                        <td className="muted">{f.sent ? x.finals.marksSent : f.mine ? x.finals.joined : '–'}</td>
                        <td><span className={`pill pill-${PILL[state]}`}>{x.finals.state[state]}</span></td>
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
              <h2>{x.finals.none}</h2>
              <p className="muted small">{x.finals.noneText}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
