import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, signOut } from '../lib/auth'
import { myClips, submitAll } from '../lib/clips'
import { nextCriterion, totals } from '../lib/coverage'
import { checklist, filmable, findCriterion, instructionFor, t } from '../lib/checklist'
import { itemDecision, openRetakes, RETAKE_UI, retakeHeading, reviewItems, rollup } from '../lib/review'
import CoverageMeter from '../components/CoverageMeter'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'
import StatusPill from '../components/StatusPill'

export default function Home({ profile }) {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [showAllClips, setShowAllClips] = useState(false)
  const lang = profile.language || 'en'

  const load = () => myClips(user.uid).then(setClips).catch((e) => setError(e.message))
  useEffect(() => { load() }, [user.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!clips) {
    if (!error) return <LoadingScreen />
    return (
      <main className="page">
        <div className="banner danger" role="alert">
          <Icon name="alert" size={20} />
          <div className="body"><strong>Could not load your clips</strong><span className="small">{error}</span></div>
        </div>
        <button className="btn lg block" style={{ marginTop: 'var(--space-4)' }} onClick={() => { setError(''); load() }}>Try again</button>
      </main>
    )
  }

  const next = nextCriterion(clips)
  const instr = next && instructionFor(next, lang)
  const retakes = openRetakes(clips)
  const hasApproved = clips.some((c) => reviewItems(c).some((i) => itemDecision(c, i.criterionId)?.status === 'approved'))
  const drafts = clips.filter((c) => c.status === 'draft').length
  const sum = totals(clips)
  const pct = sum.total ? Math.round((sum.covered / sum.total) * 100) : 0
  const filmTarget = next?.id || retakes[0]?.criterionId || filmable[0]?.id
  const visibleClips = showAllClips ? clips : clips.slice(0, 10)

  function send() {
    setSending(true)
    submitAll(clips)
      .then(load)
      .catch((e) => setError(e.message))
      .finally(() => setSending(false))
  }

  return (
    <main>
      <header className="hero">
        <div className="inner">
          <div className="spread">
            <span className="small grow" style={{ fontWeight: 'var(--weight-bold)' }} lang={lang}>
              {t(checklist.trade.name, lang)} — NVQ {checklist.trade.nvq_level}
            </span>
            <div className="cluster" style={{ flexWrap: 'nowrap', flex: 'none' }}>
              {claims.app_role === 'assessor' && <Link className="btn glass sm" to="/assessor">Assessor</Link>}
              <button className="icon-btn" onClick={signOut} aria-label="Sign out"><Icon name="logout" size={20} /></button>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
            <div className="ring" style={{ '--p': pct, '--size': '104px', '--thick': '10px' }} role="img" aria-label={`${pct}% covered`}>
              <div><b style={{ fontSize: 'var(--text-xl)' }}>{pct}%</b></div>
            </div>
            <div className="stack-sm">
              <h1 style={{ fontSize: 'var(--text-xl)' }}>{sum.covered} of {sum.total} shown</h1>
              <p className="muted small">
                {sum.weak ? `${sum.weak} to film again, ` : ''}{sum.missing} still to film
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="sheet-over with-tabbar">
        <div className="inner stack">
          {retakes.map((r) => (
            <section key={r.criterionId} className="banner warning">
              <Icon name="retake" />
              <div className="body">
                <span className="eyebrow" style={{ color: 'var(--warning-text)' }} lang={lang}>
                  {t(RETAKE_UI.title, lang)} ({r.criterionId})
                </span>
                <strong lang={lang}>{retakeHeading(r.criterion, lang)}</strong>
                <div className="small">
                  <span className="muted" lang={lang}>{t(RETAKE_UI.from, lang)}: </span>
                  <span lang={r.decision.workerLanguage || lang}>{r.decision.workerMessage || r.decision.reason}</span>
                </div>
                <Link className="btn" style={{ alignSelf: 'flex-start' }} to={`/record?c=${encodeURIComponent(r.criterionId)}`} lang={lang}>
                  <Icon name="video" size={20} />{t(RETAKE_UI.button, lang)}
                </Link>
              </div>
            </section>
          ))}

          {next ? (
            <Link className="action-tile" to={`/record?c=${encodeURIComponent(next.id)}`}>
              <span className="fab"><Icon name="video" size={34} /></span>
              <span className="pill pill-info no-dot">Next clip, about {next.seconds} seconds</span>
              <span className="title" lang={lang}>{instr.show}</span>
              {instr.why && (
                <span className="sub why-line" lang={lang}>
                  <Icon name="mic" size={20} />
                  <span>{instr.why}</span>
                </span>
              )}
              <span className="btn lg" style={{ marginTop: 'var(--space-2)' }}>Film this</span>
            </Link>
          ) : (
            <div className="banner success">
              <Icon name="check" />
              <div className="body"><strong>All filmable criteria covered</strong><span className="small">Send your clips to the assessor below.</span></div>
            </div>
          )}
        </div>

        <div className="inner">
          <CoverageMeter clips={clips} lang={lang} />

          <section aria-labelledby="clips-title">
            <div className="spread" style={{ margin: 'var(--space-8) 0 var(--space-3)' }}>
              <h2 id="clips-title" style={{ fontSize: 'var(--text-lg)' }}>Your clips</h2>
              <span className="small muted num">{clips.length}</span>
            </div>
            {clips.length ? (
              <ul className="rows">
                {visibleClips.map((c) => {
                  const crit = findCriterion(c.criterionId)
                  const st = c.decision ? rollup(c) : c.status
                  return (
                    <li key={c.docId} className="row-item">
                      <span className="icon-tile"><Icon name="video" /></span>
                      <span className="body">
                        <span className="title small" lang={lang}>{t(crit?.label, lang) || crit?.text || c.criterionId}</span>
                        <span className="meta">{c.criterionId}</span>
                      </span>
                      <span className="trail"><StatusPill status={st} /></span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="tile empty">
                <Icon name="video" size={28} />
                <p className="small">Your clips will appear here after you film.</p>
              </div>
            )}

            {clips.length > 10 && !showAllClips && (
              <button type="button" className="btn secondary block" style={{ marginTop: 'var(--space-3)' }} onClick={() => setShowAllClips(true)}>
                Show all {clips.length} clips
              </button>
            )}

            <div className="stack-sm" style={{ marginTop: 'var(--space-5)' }}>
              <button className="btn lg block" disabled={!drafts || sending} onClick={send}>
                {sending ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" size={20} />}
                {sending ? 'Sending…' : drafts ? `Send ${drafts} clip${drafts === 1 ? '' : 's'} to assessor` : 'No new clips to send'}
              </button>
              <p className="xsmall muted" style={{ textAlign: 'center' }}>
                Demo: this places your portfolio in our assessor queue. Real submission goes to VTA or NAITA.
              </p>
            </div>
          </section>

          {hasApproved && (
            <Link className="row-item" to={`/export/${user.uid}`} style={{ marginTop: 'var(--space-6)' }}>
              <span className="icon-tile brand"><Icon name="doc" /></span>
              <span className="body">
                <span className="title">My portfolio</span>
                <span className="meta">Download your approved evidence (PDF)</span>
              </span>
              <span className="trail"><Icon name="chevron-right" size={20} /></span>
            </Link>
          )}

          {error && (
            <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-4)' }}>
              <Icon name="alert" size={20} />
              <div className="body small">{error}</div>
            </div>
          )}
        </div>
      </div>

      <nav className="tabbar" aria-label="Main">
        <Link to="/" aria-current="page">
          <Icon name="home" size={22} />
          Home
        </Link>
        {filmTarget && (
          <Link to={`/record?c=${encodeURIComponent(filmTarget)}`}>
            <Icon name="video" size={22} />
            Film
          </Link>
        )}
        <Link to={`/export/${user.uid}`}>
          <Icon name="doc" size={22} />
          Portfolio
        </Link>
      </nav>
    </main>
  )
}
