import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DISTRICT_NAMES, DOCUMENT_REASONS, DOCUMENTS, t } from '@pos/shared'
import { accountText } from '../lib/accountText'
import { apiEnabled } from '../lib/api'
import { signOut, useAuth } from '../lib/auth'
import { checklistFor } from '../lib/checklist'
import { myClips } from '../lib/clips'
import { LANGUAGES } from '../lib/languages'
import { rollup } from '../lib/review'
import { dateOnly, finalClient, getApplication, latestResult, slotDay, slotTime } from '../lib/rpl'
import { errorText, rplText } from '../lib/rplText'
import { workText } from '../lib/workText'
import Icon from '../components/Icon'

/** A part that could not be read stays undefined, and the page leaves it out instead of saying "not yet". */
const orUnknown = (promise) => promise.catch(() => undefined)

function Facts({ rows }) {
  return (
    <dl className="facts">
      {rows.map(([label, value, lang]) => <div key={label}><dt>{label}</dt><dd lang={lang}>{value}</dd></div>)}
    </dl>
  )
}

function Row({ to, icon, tone = 'soft', title, meta }) {
  return (
    <li>
      <Link className="group-row" to={to}>
        <span className={`icon-tile ${tone}`}><Icon name={icon} /></span>
        <span className="body"><span className="title">{title}</span><span className="meta">{meta}</span></span>
        <span className="trail"><Icon name="chevron-right" size={20} /></span>
      </Link>
    </li>
  )
}

// /profile: everything the worker told us or sent, in one place. Only reads; details are changed in Setup,
// document photos on Your route. Personal details come from the API, for the signed-in worker only.
// `preview` (dev-only /preview/profile*): { application, result, final, clips } or { error }, nothing loaded.
export default function Profile({ profile, preview = null }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const withDetails = apiEnabled || Boolean(preview)
  const [data, setData] = useState(preview?.error ? null : preview)
  const [clips, setClips] = useState(preview?.clips)
  const [error, setError] = useState(preview?.error || null)
  const lang = profile.language || 'en'
  const x = rplText(lang)
  const p = x.profile
  const home = workText(lang).home
  const links = accountText(lang).links

  function load() {
    setError(null)
    Promise.all([getApplication(), orUnknown(latestResult()), orUnknown(finalClient.get())])
      .then(([application, result, final]) => setData({ application, result, final }))
      .catch(setError)
  }
  useEffect(() => {
    if (preview) return
    if (withDetails) load()
    orUnknown(myClips(user.uid)).then(setClips)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const a = data?.application
  const { route, documents } = a || {}
  const { result } = data || {}
  const booked = data?.final?.final
  const trade = t(checklistFor(a?.trade || profile.trade).trade.name, lang)
  const years = a?.yearsExperience ?? profile.yearsExperience
  const language = LANGUAGES.find(([code]) => code === lang)
  const name = a?.fullName || profile.name || user.displayName
  const reviewed = Object.values(documents || {}).some((d) => d.review)
  const approved = clips?.filter((c) => rollup(c) === 'approved').length

  function documentRow(type) {
    const doc = documents[type]
    const again = doc?.review?.decision === 'again'
    const meta = again ? t(DOCUMENT_REASONS[doc.review.reason], lang) : doc?.review ? x.route.accepted : doc ? x.route.waiting : p.notAdded
    return <Row key={type} to="/route" icon={again ? 'retake' : doc ? 'check' : 'camera'} tone={again ? 'warning' : doc ? 'success' : 'soft'} title={t(DOCUMENTS[type].title, lang)} meta={meta} />
  }

  const testMeta = !result ? p.notTaken
    : result.review?.decision === 'again' ? x.test.newTestAsked
      : `${p.marks(result.marks, result.outOf)} · ${result.review ? x.test.approved : x.test.waiting}`
  const finalMeta = !booked ? p.notBooked
    : booked.result ? (booked.result.outcome === 'competent' ? x.final.competent : x.final.notCompetent)
      : `${slotDay(booked.slot, lang)}, ${slotTime(booked.slot, lang)}`

  return (
    <main className="wash" lang={lang}>
      <div className="page side-page route-page">
        <div className="topnav">
          <Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link>
          <Link className="rec-code link" to="/setup" state={{ from: '/profile' }}>{x.route.change}</Link>
        </div>

        <header className="profile-head">
          <span className="avatar" aria-hidden="true"><Icon name="user" size={28} /></span>
          <div>
            <h1 className="rec-title">{name || p.title}</h1>
            <p className="page-lead">{trade}</p>
            {user.email && <p className="form-hint">{user.email}</p>}
          </div>
        </header>

        <section className="home-section" aria-labelledby="work-title">
          <h2 id="work-title" className="section-label">{x.setup.title[0]}</h2>
          <Facts rows={[
            [x.setup.trade, trade],
            ...(years === undefined ? [] : [[x.setup.years, `${years} ${x.setup.yearUnit(years)}`]]),
            ...(a ? [
              [x.route.kicker, route.level ? x.route.level(route.level) : x.route.notOpen],
              [x.setup.workNow, x.setup.work[a.workType][0]],
              [x.setup.held, a.heldLevel ? x.setup.level(a.heldLevel) : x.setup.none],
            ] : []),
            [x.setup.language, language[1]],
          ]} />
        </section>

        {withDetails && (
          <section className="home-section" aria-labelledby="you-title">
            <h2 id="you-title" className="section-label">{x.setup.title[1]}</h2>
            {a ? (
              <>
                <Facts rows={[
                  [x.setup.fullName, a.fullName],
                  [x.setup.nic, a.nic],
                  [x.setup.birthDate, dateOnly(a.birthDate, lang)],
                  [x.setup.address, a.address],
                  [x.setup.district, DISTRICT_NAMES[a.district][lang] || a.district],
                ]} />
                {reviewed && <p className="form-hint">{p.checkedAgain}</p>}
                <div className="rec-proof">
                  <span className="ic"><Icon name="shield" size={18} /></span>
                  <span><b>{x.keptPrivate}</b> {x.setup.privacy}</span>
                </div>
              </>
            ) : error ? (
              <>
                <div className="banner danger" role="alert">
                  <Icon name="alert" size={20} />
                  <div className="body"><strong>{x.setup.loadFailed}</strong><span className="small">{errorText(error, lang)}</span></div>
                </div>
                <button type="button" className="btn secondary block" style={{ marginTop: 'var(--space-3)' }} onClick={load}>{x.tryAgain}</button>
              </>
            ) : data ? (
              <>
                <p className="form-hint">{x.route.detailsLead}</p>
                <Link className="btn dark block" style={{ marginTop: 'var(--space-4)' }} to="/setup" state={{ from: '/profile' }}>{x.route.fillIn}</Link>
              </>
            ) : (
              <p className="profile-wait" role="status"><span className="spinner" aria-hidden="true" />{p.loading}</p>
            )}
          </section>
        )}

        {a && route.documents.length > 0 && (
          <section className="home-section" aria-labelledby="papers-title">
            <h2 id="papers-title" className="section-label">{p.documents}</h2>
            <ul className="group-list">{route.documents.map(documentRow)}</ul>
          </section>
        )}

        {(clips || a) && (
          <section className="home-section" aria-labelledby="sent-title">
            <h2 id="sent-title" className="section-label">{p.evidence}</h2>
            <ul className="group-list">
              {clips && <Row to={`/export/${user.uid}`} icon="video" title={home.yourClips} meta={p.clips(clips.length, approved)} />}
              {route?.needsKnowledgeTest && result !== undefined && <Row to="/test" icon="mic" title={x.test.title} meta={testMeta} />}
              {route?.needsKnowledgeTest && data.final !== undefined && <Row to="/final" icon="users" title={x.final.title} meta={finalMeta} />}
            </ul>
          </section>
        )}

        <section className="home-section" aria-labelledby="data-title">
          <h2 id="data-title" className="section-label">{links.yourData}</h2>
          <ul className="group-list">
            {[['/privacy', 'shield', links.policy], ['/delete-my-data', 'trash', links.deleteData]].map(([to, icon, label]) => (
              <li key={to}>
                <Link className="group-row" to={to}>
                  <Icon name={icon} size={22} />
                  <span className="body"><span className="title">{label}</span></span>
                  <span className="trail"><Icon name="chevron-right" size={20} /></span>
                </Link>
              </li>
            ))}
            <li>
              <button type="button" className="group-row" onClick={() => { navigate('/'); signOut() }}>
                <Icon name="logout" size={22} />
                <span className="body"><span className="title">{home.signOut}</span></span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </main>
  )
}
