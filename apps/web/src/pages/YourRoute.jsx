import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DOCUMENT_REASONS, DOCUMENTS, OPTIONAL_DOCUMENTS, t } from '@pos/shared'
import { checklistFor } from '../lib/checklist'
import { getApplication, sendDocument } from '../lib/rpl'
import { errorText, rplText } from '../lib/rplText'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'

// The end of Join: the level this worker can go for, and only the documents they need.
// Photos go to private storage for an official to check. They are never sent to AI.
// `preview` (dev-only /preview/route*): { application }, nothing loaded or sent.
export default function YourRoute({ profile, preview = null }) {
  const [application, setApplication] = useState(preview?.application)
  const [error, setError] = useState('')
  const [sending, setSending] = useState('')
  const lang = profile.language || 'en'
  const x = rplText(lang)

  const load = () => getApplication().then(setApplication).catch((e) => setError(errorText(e, lang)))
  useEffect(() => { if (!preview) load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (application === undefined && !error) return <LoadingScreen />
  if (!application) {
    return (
      <main className="wash rec-notice" lang={lang}>
        <div className="page cascade">
          <div className="topnav">
            <Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link>
          </div>
          <div className="notice-body">
            <span className="icon-orb" aria-hidden="true"><Icon name={error ? 'alert' : 'user'} size={28} /></span>
            <h1 className="rec-title">{error ? x.route.failed : x.route.detailsFirst}</h1>
            <p className="page-lead">{error || x.route.detailsLead}</p>
          </div>
          <div className="sticky-cta">
            {error
              ? <button type="button" className="btn dark block cta" onClick={() => { setError(''); load() }}>{x.tryAgain}</button>
              : <Link className="btn dark block cta" to="/setup">{x.route.fillIn}</Link>}
          </div>
        </div>
      </main>
    )
  }

  const { route, documents } = application
  const trade = t(checklistFor(application.trade).trade.name, lang)
  const needed = route.documents.filter((d) => !OPTIONAL_DOCUMENTS.includes(d))
  const added = needed.filter((d) => documents[d] && documents[d].review?.decision !== 'again').length

  async function onPhoto(type, input) {
    const file = input.files?.[0]
    input.value = '' // so choosing the same photo again still counts
    if (!file || sending) return
    setSending(type)
    setError('')
    try {
      setApplication(preview
        ? { ...application, documents: { ...documents, [type]: { uploadedAt: new Date().toISOString() } } }
        : await sendDocument(type, file))
    } catch (e) {
      setError(errorText(e, lang))
    }
    setSending('')
  }

  return (
    <main className="wash" lang={lang}>
      <div className="page cascade side-page route-page">
        <div className="topnav">
          <Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link>
          <Link className="rec-code link" to="/setup">{x.route.change}</Link>
        </div>

        <header className="route-card">
          <p className="route-kicker">{x.route.kicker} · {trade}</p>
          <h1>{route.level ? x.route.level(route.level) : x.route.notOpen}</h1>
          <p>{t(route.reason, lang)}</p>
        </header>

        {route.toLevel4.length > 0 && (
          <section className="home-section">
            <h2 className="section-label">{x.route.level4Needs}</h2>
            <ul className="group-list">
              {route.toLevel4.map((need) => (
                <li key={need.en} className="group-row"><Icon name="clock" size={20} /><span className="body"><span className="title">{t(need, lang)}</span></span></li>
              ))}
            </ul>
            <p className="form-hint">{route.level === 3 ? x.route.practise3 : x.route.practise}</p>
          </section>
        )}

        {route.level && (
          <section className="home-section" aria-labelledby="docs-title">
            <div className="head">
              <h2 id="docs-title" className="section-label">{x.route.documents}</h2>
              <span className="count">{x.route.added(added, needed.length)}</span>
            </div>
            <ul className="rows">
              {route.documents.map((type) => {
                const doc = DOCUMENTS[type]
                const again = documents[type]?.review?.decision === 'again' && documents[type].review
                const accepted = documents[type]?.review?.decision === 'accepted'
                const done = documents[type] && !again
                return (
                  <li key={type}>
                    <label className="row-item doc-row" aria-busy={sending === type}>
                      <span className={`icon-tile ${done ? 'success' : again ? 'warning' : 'soft'}`}>
                        {sending === type ? <span className="spinner" aria-hidden="true" /> : <Icon name={done ? 'check' : again ? 'retake' : 'camera'} />}
                      </span>
                      <span className="body">
                        <span className="title">{t(doc.title, lang)}</span>
                        <span className="meta">
                          {sending === type ? x.route.sending : again ? t(DOCUMENT_REASONS[again.reason], lang) : accepted ? x.route.accepted : done ? x.route.waiting : t(doc.hint, lang)}
                        </span>
                        {sending !== type && !accepted && <span className="act">{again ? x.route.takeAgain : done ? x.route.replace : OPTIONAL_DOCUMENTS.includes(type) ? x.route.takeOptional : x.route.takePhoto}</span>}
                      </span>
                      <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={Boolean(sending) || accepted} onChange={(e) => onPhoto(type, e.target)} aria-label={`${t(doc.title, lang)}: ${done ? x.route.replace : x.route.takePhoto}`} />
                    </label>
                    {type === 'gn-certificate' && !done && (
                      <Link className="btn tonal block letter-link" to={preview ? '/preview/letter' : '/letter'}>
                        <Icon name="doc" size={20} />{x.route.letter}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className="rec-proof">
              <span className="ic"><Icon name="shield" size={18} /></span>
              <span><b>{x.keptPrivate}</b> {x.route.privacy}</span>
            </div>
          </section>
        )}

        {error && (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-4)' }}>
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
          </div>
        )}

        <div className="sticky-cta">
          {route.needsKnowledgeTest ? (
            <>
              <Link className="btn dark block cta" to={preview ? '/preview/test' : '/test'}>
                {x.route.goTest}<Icon name="chevron-right" size={22} />
              </Link>
              {/* The test stays the next step on Home. */}
              <Link className="btn ghost block" to="/">{x.skipTest}</Link>
            </>
          ) : (
            <Link className="btn dark block cta" to="/">{x.route.goTasks}<Icon name="chevron-right" size={22} /></Link>
          )}
          {route.needsKnowledgeTest && added < needed.length && (
            <p className="form-hint" style={{ textAlign: 'center' }}>{x.route.later}</p>
          )}
        </div>
      </div>
    </main>
  )
}
