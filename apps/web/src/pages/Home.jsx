import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiEnabled } from '../lib/api'
import { useAuth, signOut } from '../lib/auth'
import { myClips, submitAll } from '../lib/clips'
import { criterionStatus, nextCriterion, totals } from '../lib/coverage'
import { checklist, filmable, findCriterion, instructionFor, setActiveTrade, t } from '../lib/checklist'
import { devUploadEnabled } from '../lib/integrity'
import { workText } from '../lib/workText'
import { accountText } from '../lib/accountText'
import { itemDecision, openRetakes, RETAKE_UI, retakeHeading, reviewItems, rollup } from '../lib/review'
import { errorText } from '../lib/rplText'
import ArcGauge from '../components/ArcGauge'
import CoverageMeter from '../components/CoverageMeter'
import Icon from '../components/Icon'
import Journey from '../components/Journey'
import LoadingScreen from '../components/LoadingScreen'
import StatusPill from '../components/StatusPill'

// `previewClips` (dev-only /preview/home): sample clips, nothing loaded or sent.
const tsMillis = (ts) => (ts?.toMillis ? ts.toMillis() : ts?.seconds ? ts.seconds * 1000 : typeof ts === 'number' ? ts : ts ? Date.parse(ts) || 0 : 0)
/** "2h ago" style age of a timestamp, or '' when unknown. */
function ago(ts, x) {
  const ms = tsMillis(ts)
  if (!ms) return ''
  const min = Math.max(0, Math.round((Date.now() - ms) / 60000))
  if (min < 1) return x.now
  if (min < 60) return x.minutes(min)
  const hr = Math.round(min / 60)
  if (hr < 24) return x.hours(hr)
  return x.days(Math.round(hr / 24))
}

export default function Home({ profile, previewClips = null, previewJourney = null }) {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(previewClips)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [showAllClips, setShowAllClips] = useState(false)
  const lang = profile.language || 'en'
  const text = workText(lang)
  const x = text.home
  const links = accountText(lang).links
  setActiveTrade(profile.trade) // coverage, next prompt and the meter follow this worker's trade

  const load = () => (previewClips ? Promise.resolve() : myClips(user.uid).then(setClips).catch((e) => setError(errorText(e, lang))))
  useEffect(() => { load() }, [user.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!clips) {
    if (!error) return <LoadingScreen />
    return (
      <main className="page" lang={lang}>
        <div className="banner danger" role="alert">
          <Icon name="alert" size={20} />
          <div className="body"><strong>{x.loadFailed}</strong><span className="small">{error}</span></div>
        </div>
        <button className="btn lg block" style={{ marginTop: 'var(--space-4)' }} onClick={() => { setError(''); load() }}>{text.common.tryAgain}</button>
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
  const filmTarget = next?.id || retakes[0]?.criterionId || filmable[0]?.id
  const visibleClips = showAllClips ? clips : clips.slice(0, 10)

  function send() {
    if (previewClips) return
    setSending(true)
    submitAll(clips)
      .then(load)
      .catch((e) => setError(errorText(e, lang)))
      .finally(() => setSending(false))
  }

  const [redo, ...moreRedos] = retakes

  return (
    <main className="wash home-screen" lang={lang}>
      <div className="page with-tabbar cascade home-page">
        <div className="home-top">
          <img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} />
          <div className="actions">
            {devUploadEnabled() && <Link className="btn secondary sm" to="/demo">{x.demo}</Link>}
            {claims.app_role === 'assessor' && <Link className="btn secondary sm" to="/assessor">{x.assessor}</Link>}
            {claims.tvec_officer === true && <Link className="btn secondary sm" to="/officer">{x.officer}</Link>}
            <button className="icon-btn" onClick={signOut} aria-label={x.signOut}><Icon name="logout" size={20} /></button>
          </div>
        </div>

        {(previewJourney || (apiEnabled && !previewClips)) && (
          <Journey lang={lang} skillsDone={sum.covered === sum.total} preview={previewJourney} />
        )}

        {/* Desktop: the gauge beside the next task and tiles, then the lists full width (see the CSS).
            The wrappers are display: contents, so on phones the single column is unchanged. */}
        <div className="home-main">
        <section className="gauge-card" aria-labelledby="progress-title">
          <p className="gauge-trade" lang={lang}>{t(checklist.trade.name, lang)} · {text.common.level(checklist.trade.nvq_level)}</p>
          <div className="gauge-wrap">
            <ArcGauge
              covered={sum.covered}
              weak={sum.weak}
              total={sum.total}
              label={x.gauge(sum.total, sum.covered, sum.weak, sum.missing)}
            />
            <div className="gauge-center">
              <h1 id="progress-title" className="gauge-num"><b>{sum.covered}</b><span> / {sum.total}</span></h1>
              <p className="gauge-sub">{x.shown}{sum.weak ? ` · ${x.toFilmAgain(sum.weak)}` : ''}</p>
            </div>
          </div>
        </section>

        <section className="redo-card" aria-label={redo ? x.askedAgain : x.upNext}>
          {redo ? (
            <>
              <div className="redo-who">
                <span className="avatar" aria-hidden="true"><Icon name="user" size={20} /><span className="dot" /></span>
                <span>
                  <span className="name" style={{ display: 'block' }}>{x.yourAssessor}</span>
                  <span className="sub" style={{ display: 'block' }} lang={lang}>
                    {t(RETAKE_UI.title, lang)}{ago(redo.decision.at, text.ago) && ` · ${ago(redo.decision.at, text.ago)}`}
                  </span>
                </span>
              </div>
              <blockquote className="slot-quote" lang={redo.decision.workerLanguage || lang}>
                “{redo.decision.workerMessage || redo.decision.reason}”
              </blockquote>
              <div className="slot-task">
                <span className="t" lang={lang}>{retakeHeading(redo.criterion, lang)}</span>
                <span className="code">{redo.criterionId}</span>
              </div>
              <Link className="btn dark lg" to={`/record?c=${encodeURIComponent(redo.criterionId)}`} lang={lang}>
                <Icon name="retake" size={20} />{t(RETAKE_UI.button, lang)}
              </Link>
              {moreRedos.map((r) => (
                <Link key={r.criterionId} className="upnext-row" to={`/record?c=${encodeURIComponent(r.criterionId)}`}>
                  <span className="ic redo"><Icon name="retake" size={20} /></span>
                  <span className="body">
                    <span className="label" lang={lang}>{t(RETAKE_UI.title, lang)}</span>
                    <span className="title" lang={lang}>{retakeHeading(r.criterion, lang)}</span>
                  </span>
                  <Icon name="chevron-right" size={20} />
                </Link>
              ))}
            </>
          ) : next ? (
            <>
              <p className="slot-kicker">{x.upNextSeconds(next.seconds)}</p>
              <p className="slot-quote" style={{ marginTop: 'var(--space-2)' }} lang={lang}>{instr.show}</p>
              <div className="slot-task">
                {instr.why && (
                  <span className="d" lang={lang}><Icon name="mic" size={16} /><span>{instr.why}</span></span>
                )}
                <span className="code">{next.id}</span>
              </div>
              <Link className="btn dark lg" to={`/record?c=${encodeURIComponent(next.id)}`}>
                <Icon name="video" size={20} />{x.filmThis}
              </Link>
            </>
          ) : (
            <>
              <p className="slot-kicker">{x.allFilmed}</p>
              <p className="slot-quote" style={{ marginTop: 'var(--space-2)' }}>{x.allFilmedTitle}</p>
              <p className="slot-task"><span className="d">{x.allFilmedText}</span></p>
            </>
          )}
        </section>

        <div className="tile-row">
          {redo && next ? (
            <Link className="mini-tile" to={`/record?c=${encodeURIComponent(next.id)}`}>
              <span className="ic"><Icon name="video" size={20} /></span>
              <span className="label">{x.upNext}</span>
              <span className="title" lang={lang}>{t(next.label, lang) || instr.show}</span>
            </Link>
          ) : (
            <Link className="mini-tile" to={`/export/${user.uid}`}>
              <span className="ic"><Icon name="doc" size={20} /></span>
              <span className="label">{x.portfolio}</span>
              <span className="title">{hasApproved ? x.downloadPdf : x.seeEvidence}</span>
            </Link>
          )}
          <a className="mini-tile" href="#clips-title">
            <span className="ic"><Icon name="send" size={20} /></span>
            <span className="label">{drafts ? x.readyToSend : x.nothingToSend}</span>
            <span className="title">{x.clips(drafts)}</span>
          </a>
        </div>

        </div>

        <div className="home-side">
        <CoverageMeter clips={clips} lang={lang} />

        <section className="home-section" aria-labelledby="clips-title">
          <div className="head">
            <h2 id="clips-title" className="section-label">{x.yourClips}</h2>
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
                    <span className="trail"><StatusPill status={st} lang={lang} /></span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="todo-card">
              <span className="text">{x.noClips}</span>
            </div>
          )}

          {clips.length > 10 && !showAllClips && (
            <button type="button" className="btn ghost block" style={{ marginTop: 'var(--space-2)' }} onClick={() => setShowAllClips(true)}>
              {x.showAllClips(clips.length)}
            </button>
          )}

          <div className="home-send" style={{ marginTop: 'var(--space-4)' }}>
            <button className={`btn block cta ${next ? 'secondary' : 'dark'}`} disabled={!drafts || sending} onClick={send}>
              {sending ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" size={20} />}
              {sending ? x.sending : drafts ? x.send(drafts) : x.noNewClips}
            </button>
            <p className="form-hint" style={{ textAlign: 'center' }}>
              {x.demoNote}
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
                    <span className="title">{x.myPortfolio}</span>
                    <span className="meta">{x.downloadApproved}</span>
                  </span>
                  <span className="trail"><Icon name="chevron-right" size={20} /></span>
                </Link>
              </li>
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
          </ul>
        </section>

        {error && (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-4)' }}>
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
          </div>
        )}
        </div>
      </div>

      <nav className="tabbar home-nav" aria-label={x.nav}>
        <Link to="/" aria-current="page">
          <Icon name="home" size={22} />
          {x.tabHome}
        </Link>
        {filmTarget && (
          <Link to={`/record?c=${encodeURIComponent(filmTarget)}`}>
            <Icon name="video" size={22} />
            {x.tabFilm}
          </Link>
        )}
        <Link to={`/export/${user.uid}`}>
          <Icon name="doc" size={22} />
          {x.tabPortfolio}
        </Link>
      </nav>
    </main>
  )
}
