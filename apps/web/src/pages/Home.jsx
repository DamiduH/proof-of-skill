import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, signOut } from '../lib/auth'
import { myClips, submitAll } from '../lib/clips'
import { criterionStatus, nextCriterion, totals } from '../lib/coverage'
import { checklist, filmable, findCriterion, instructionFor, t } from '../lib/checklist'
import { itemDecision, openRetakes, RETAKE_UI, retakeHeading, reviewItems, rollup } from '../lib/review'
import CoverageMeter from '../components/CoverageMeter'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'
import StatusPill from '../components/StatusPill'

// `previewClips` (dev-only /preview/home): sample clips, nothing loaded or sent.
export default function Home({ profile, previewClips = null }) {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(previewClips)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [showAllClips, setShowAllClips] = useState(false)
  const lang = profile.language || 'en'

  const load = () => (previewClips ? Promise.resolve() : myClips(user.uid).then(setClips).catch((e) => setError(e.message)))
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

  const retakes = openRetakes(clips)
  // A re-take request already asks for that criterion, so Next clip skips it (no duplicate card).
  const retakeIds = new Set(retakes.map((r) => r.criterionId))
  const firstNext = nextCriterion(clips)
  const next = firstNext && retakeIds.has(firstNext.id)
    ? filmable.find((c) => !retakeIds.has(c.id) && criterionStatus(c.id, clips) === 'missing')
      || filmable.find((c) => !retakeIds.has(c.id) && criterionStatus(c.id, clips) === 'weak')
      || null
    : firstNext
  const instr = next && instructionFor(next, lang)
  const hasApproved = clips.some((c) => reviewItems(c).some((i) => itemDecision(c, i.criterionId)?.status === 'approved'))
  const drafts = clips.filter((c) => c.status === 'draft').length
  const sum = totals(clips)
  const pct = sum.total ? Math.round((sum.covered / sum.total) * 100) : 0
  const filmTarget = next?.id || retakes[0]?.criterionId || filmable[0]?.id
  const visibleClips = showAllClips ? clips : clips.slice(0, 10)

  function send() {
    if (previewClips) return
    setSending(true)
    submitAll(clips)
      .then(load)
      .catch((e) => setError(e.message))
      .finally(() => setSending(false))
  }

  const todoLeft = [sum.weak && `${sum.weak} to film again`, sum.missing && `${sum.missing} still to film`].filter(Boolean).join(' · ')

  return (
    <main className="wash">
      <div className="page with-tabbar">
        <div className="home-top">
          <img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} />
          <div className="actions">
            {claims.app_role === 'assessor' && <Link className="btn secondary sm" to="/assessor">Assessor</Link>}
            <button className="icon-btn" onClick={signOut} aria-label="Sign out"><Icon name="logout" size={20} /></button>
          </div>
        </div>

        <header className="home-head">
          <p className="section-label" lang={lang}>{t(checklist.trade.name, lang)} · NVQ {checklist.trade.nvq_level}</p>
          <h1 className="page-title num">{sum.covered} of {sum.total} <span className="accent">shown</span></h1>
          <div className="meter" role="img" aria-label={`${sum.covered} covered, ${sum.weak} weak, ${sum.missing} missing`}>
            <div className="meter-covered" style={{ width: `${pct}%` }} />
            <div className="meter-weak" style={{ width: `${sum.total ? (sum.weak / sum.total) * 100 : 0}%` }} />
          </div>
          {todoLeft && <p className="form-hint num">{todoLeft}</p>}
        </header>

        <section className="home-section" aria-labelledby="todo-title">
          <div className="head"><h2 id="todo-title" className="section-label">To do</h2></div>
          <div className="todo">
            {retakes.map((r) => (
              <article key={r.criterionId} className="todo-card retake">
                <span className="kicker" lang={lang}>{t(RETAKE_UI.title, lang)} · {r.criterionId}</span>
                <span className="title" lang={lang}>{retakeHeading(r.criterion, lang)}</span>
                <p className="text">
                  <strong lang={lang}>{t(RETAKE_UI.from, lang)}: </strong>
                  <span lang={r.decision.workerLanguage || lang}>{r.decision.workerMessage || r.decision.reason}</span>
                </p>
                <Link className="btn dark" to={`/record?c=${encodeURIComponent(r.criterionId)}`} lang={lang}>
                  <Icon name="retake" size={20} />{t(RETAKE_UI.button, lang)}
                </Link>
              </article>
            ))}

            {next ? (
              <article className="todo-card">
                <span className="kicker">Next clip · about {next.seconds} seconds</span>
                <span className="title" lang={lang}>{instr.show}</span>
                {instr.why && (
                  <p className="text why" lang={lang}>
                    <Icon name="mic" size={18} />
                    <span>{instr.why}</span>
                  </p>
                )}
                <Link className="btn dark block cta" to={`/record?c=${encodeURIComponent(next.id)}`}>
                  <Icon name="video" size={22} />Film this
                </Link>
              </article>
            ) : (
              <article className="todo-card">
                <span className="kicker">All filmed</span>
                <span className="title">Every filmable criterion has a clip.</span>
                <p className="text">Send your clips to the assessor below.</p>
              </article>
            )}
          </div>
        </section>

        <CoverageMeter clips={clips} lang={lang} />

        <section className="home-section" aria-labelledby="clips-title">
          <div className="head">
            <h2 id="clips-title" className="section-label">Your clips</h2>
            <span className="count">{clips.length}</span>
          </div>
          {clips.length ? (
            <ul className="group-list">
              {visibleClips.map((c) => {
                const crit = findCriterion(c.criterionId)
                const st = c.decision ? rollup(c) : c.status
                return (
                  <li key={c.docId} className="group-row">
                    <span className="body">
                      <span className="title" lang={lang}>{t(crit?.label, lang) || crit?.text || c.criterionId}</span>
                      <span className="meta">{c.criterionId}</span>
                    </span>
                    <span className="trail"><StatusPill status={st} /></span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="todo-card">
              <span className="text">Your clips will appear here after you film.</span>
            </div>
          )}

          {clips.length > 10 && !showAllClips && (
            <button type="button" className="btn ghost block" style={{ marginTop: 'var(--space-2)' }} onClick={() => setShowAllClips(true)}>
              Show all {clips.length} clips
            </button>
          )}

          <div style={{ marginTop: 'var(--space-4)' }}>
            <button className={`btn block cta ${next ? 'secondary' : 'dark'}`} disabled={!drafts || sending} onClick={send}>
              {sending ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" size={20} />}
              {sending ? 'Sending…' : drafts ? `Send ${drafts} clip${drafts === 1 ? '' : 's'} to assessor` : 'No new clips to send'}
            </button>
            <p className="form-hint" style={{ textAlign: 'center' }}>
              Demo: this places your portfolio in our assessor queue. Real submission goes to VTA or NAITA.
            </p>
          </div>
        </section>

        {hasApproved && (
          <section className="home-section">
            <ul className="group-list">
              <li>
                <Link className="group-row" to={`/export/${user.uid}`}>
                  <Icon name="doc" size={22} />
                  <span className="body">
                    <span className="title">My portfolio</span>
                    <span className="meta">Download your approved evidence (PDF)</span>
                  </span>
                  <span className="trail"><Icon name="chevron-right" size={20} /></span>
                </Link>
              </li>
            </ul>
          </section>
        )}

        {error && (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-4)' }}>
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
          </div>
        )}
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
