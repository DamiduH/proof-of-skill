import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar, fmtDay } from '../lib/assessor'
import { checklistFor } from '../lib/checklist'
import { testsClient } from '../lib/rpl'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import Icon from '../components/Icon'
import { AssessorOnly } from './Finals'

const PILL = { 'to-check': 'info', checked: 'pending', approved: 'approved', again: 'warning' }

// Assessors: every finished knowledge test, unchecked ones first. A row opens /tests/:uid.
// `preview` (dev-only /preview/tests): { linkFor, back }, with a sample `client`.
export default function Tests({ client = testsClient, preview = null }) {
  const { claims } = useAuth()
  const nav = useNavigate()
  const [lang, chooseLang] = useDeskLanguage()
  const d = deskText(lang)
  const x = d.tests
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [tests, setTests] = useState(null)
  const [error, setError] = useState('')
  const linkFor = preview?.linkFor || ((uid) => `/tests/${uid}`)
  const load = () => client.list().then(setTests).catch((e) => setError(e))
  useEffect(() => { if (isAssessor) load() }, [isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!isAssessor) return <AssessorOnly lang={lang} />
  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  return (
    <div className="desk as-shell" lang={lang}>
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/assessor'} aria-label={d.review.back}><Icon name="chevron-left" size={18} /></Link>
        <span className="as-crumb">{d.desk.title}</span>
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
      </header>
      <main className="as-main">
        <div className="as-head"><div><p className="slot-kicker">{x.kicker}</p><h1 className="as-title">{x.title}</h1></div></div>
        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div>
            <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>{d.tryAgain}</button>
          </div>
        )}
        <section className="as-card">
          {!tests ? (
            !error && <div className="as-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
          ) : tests.length ? (
            <div className="of-scroll">
              <table className="as-table of-table">
                <thead><tr><th>{d.desk.worker}</th><th>{d.finals.trade}</th><th>{d.language}</th><th>{x.taken}</th><th>{x.marks}</th><th>{d.finals.status}</th><th aria-label={d.open} /></tr></thead>
                <tbody>
                  {tests.map((r) => (
                    <tr key={r.uid} onClick={() => nav(linkFor(r.uid))}>
                      <td><Link className="as-person" to={linkFor(r.uid)} onClick={(e) => e.stopPropagation()}><span className="as-avatar" aria-hidden="true">{firstChar(r.fullName)}</span><span className="name">{r.fullName}</span></Link></td>
                      <td>{t(checklistFor(r.trade).trade.name, lang)}</td>
                      <td>{d.languages[r.language]}</td>
                      <td className="muted">{fmtDay(r.finishedAt, lang)}</td>
                      <td>{r.marks}/{r.outOf}</td>
                      <td><span className={`pill pill-${PILL[r.state]}`}>{x.state[r.state]}</span></td>
                      <td className="as-chev"><Icon name="chevron-right" size={18} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="as-empty">
              <span className="icon-orb" aria-hidden="true"><Icon name="mic" size={26} /></span>
              <h2>{x.none}</h2>
              <p className="muted small">{x.noneText}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
