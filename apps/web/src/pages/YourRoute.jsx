import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DOCUMENT_REASONS, DOCUMENTS, OPTIONAL_DOCUMENTS, t } from '@pos/shared'
import { checklistFor } from '../lib/checklist'
import { getApplication, sendDocument } from '../lib/rpl'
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

  const load = () => getApplication().then(setApplication).catch((e) => setError(e.message))
  useEffect(() => { if (!preview) load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (application === undefined && !error) return <LoadingScreen />
  if (!application) {
    return (
      <main className="wash rec-notice">
        <div className="page cascade">
          <div className="topnav">
            <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
          </div>
          <div className="notice-body">
            <span className="icon-orb" aria-hidden="true"><Icon name={error ? 'alert' : 'user'} size={28} /></span>
            <h1 className="rec-title">{error ? 'We couldn’t load your route' : 'Tell us about you first'}</h1>
            <p className="page-lead">{error || 'We need a few details to find your NVQ level and documents.'}</p>
          </div>
          <div className="sticky-cta">
            {error
              ? <button type="button" className="btn dark block cta" onClick={() => { setError(''); load() }}>Try again</button>
              : <Link className="btn dark block cta" to="/setup">Fill in my details</Link>}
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
      setError(e.message || String(e))
    }
    setSending('')
  }

  return (
    <main className="wash">
      <div className="page cascade route-page">
        <div className="topnav">
          <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
          <Link className="rec-code link" to="/setup">Change my details</Link>
        </div>

        <header className="route-card">
          <p className="route-kicker">Your route · <span lang={lang}>{trade}</span></p>
          <h1>{route.level ? `NVQ Level ${route.level}` : 'Not open yet'}</h1>
          <p>{route.reason}</p>
        </header>

        {route.toLevel4.length > 0 && (
          <section className="home-section">
            <h2 className="section-label">What Level 4 still needs</h2>
            <ul className="group-list">
              {route.toLevel4.map((x) => (
                <li key={x} className="group-row"><Icon name="clock" size={20} /><span className="body"><span className="title">{x}</span></span></li>
              ))}
            </ul>
            <p className="form-hint">
              The filming tasks here are for Level 4. You can still use them to practise{route.level === 3 ? ', and an RPL centre can take your Level 3 application' : ''}.
            </p>
          </section>
        )}

        {route.level && (
          <section className="home-section" aria-labelledby="docs-title">
            <div className="head">
              <h2 id="docs-title" className="section-label">Documents you need</h2>
              <span className="count">{added} of {needed.length} added</span>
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
                        <span className="title" lang={lang}>{t(doc.title, lang)}</span>
                        <span className="meta" lang={again && sending !== type ? lang : undefined}>
                          {sending === type ? 'Sending…' : again ? t(DOCUMENT_REASONS[again.reason], lang) : accepted ? 'Accepted by a TVEC officer.' : done ? 'Added. A TVEC officer will check it.' : doc.hint}
                        </span>
                        {sending !== type && !accepted && <span className="act">{again ? 'Take it again' : done ? 'Replace' : OPTIONAL_DOCUMENTS.includes(type) ? 'Take photo, if you have it' : 'Take photo'}</span>}
                      </span>
                      <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={Boolean(sending) || accepted} onChange={(e) => onPhoto(type, e.target)} aria-label={`${done ? 'Replace' : 'Take a photo of'} ${doc.title.en}`} />
                    </label>
                    {type === 'gn-certificate' && !done && (
                      <Link className="btn tonal block letter-link" to={preview ? '/preview/letter' : '/letter'}>
                        <Icon name="doc" size={20} />Get your request letter
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className="rec-proof">
              <span className="ic"><Icon name="shield" size={18} /></span>
              <span><b>Kept private.</b> An official checks your documents. They are never sent to AI.</span>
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
            <Link className="btn dark block cta" to={preview ? '/preview/test' : '/test'}>
              Go to the knowledge test<Icon name="chevron-right" size={22} />
            </Link>
          ) : (
            <Link className="btn dark block cta" to="/">Go to my tasks<Icon name="chevron-right" size={22} /></Link>
          )}
          {route.needsKnowledgeTest && added < needed.length && (
            <p className="form-hint" style={{ textAlign: 'center' }}>You can add documents later.</p>
          )}
        </div>
      </div>
    </main>
  )
}
