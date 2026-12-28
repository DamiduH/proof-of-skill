import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { decideItem, getProfile, submittedClipsFor } from '../lib/clips'
import { playbackUrlFor } from '../lib/evidence'
import { usePlaybackLink } from '../lib/usePlaybackLink'
import { composeRetake } from '../lib/gemini'
import { checklistFor, findUnit, t } from '../lib/checklist'
import { toSeconds } from '../lib/coverage'
import { sha256Hex } from '../lib/integrity'
import { isManipulated } from '@pos/shared/analysis'
import { englishReason, itemDecision, reasonIn, REJECT_REASONS, reviewItems, rollup } from '../lib/review'
import { candidateRef, firstChar, fmtDay, itemCounts, tsMillis } from '../lib/assessor'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import { useAnalysisIn } from '../lib/analysisIn'
import { workText } from '../lib/workText'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import AnalysisView from '../components/AnalysisView'
import Icon from '../components/Icon'
import IntegrityBadge from '../components/IntegrityBadge'
import StatusPill from '../components/StatusPill'
import PortfolioApproval from '../components/PortfolioApproval'
import { apiEnabled } from '../lib/api'
import { AssessorOnly } from './Finals'

const clipRef = (c) => `V-${(c.clipId || c.docId).slice(0, 6).toUpperCase()}`

// One worker. Left: the clip playing, its integrity facts and the list of clips.
// Right: a conversation about the selected clip — the worker's clip, Gemini's pre-check,
// one card per criterion, your decisions as replies, and a composer for the active criterion.
// Keys: J/K move between criteria (across clips), A approve, R reject.
// `preview` (dev-only): { uid, clips, profile, back }. Decisions stay in memory.
export default function AssessorCandidate({ preview = null }) {
  const params = useParams()
  const uid = preview?.uid || params.uid
  const { user, claims } = useAuth()
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const back = preview?.back || '/assessor'
  const [lang, chooseLang] = useDeskLanguage()
  const d = deskText(lang)
  const x = d.review
  const ownClips = !preview && uid === user?.uid // nobody decides their own clips; the Firestore rules refuse it too

  const [clips, setClips] = useState(preview?.clips || null)
  const [profile, setProfile] = useState(preview?.profile)
  const [activeKey, setActiveKey] = useState('')
  const [error, setError] = useState('')
  const [hashes, setHashes] = useState({}) // docId -> 'checking' | 'match' | 'changed' | 'error'
  const [composer, setComposer] = useState(null) // { key, mode: 'reject' | 'preview', codes, note, message, method }
  const [busy, setBusy] = useState(false)
  const cardRefs = useRef({})
  const threadRef = useRef(null)

  useEffect(() => {
    if (preview || !isAssessor) return
    submittedClipsFor(uid).then(setClips).catch((e) => setError(e))
    getProfile(uid).then(setProfile).catch(() => setProfile(null))
  }, [uid, isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps

  // Clips in checklist order (unit), then oldest first; one key per criterion to review.
  const unitOrder = useMemo(() => Object.fromEntries(checklistFor(profile?.trade).units.map((u, i) => [u.id, i])), [profile?.trade])
  const ordered = useMemo(
    () => [...(clips || [])].sort((a, b) => (unitOrder[a.unitId] ?? 99) - (unitOrder[b.unitId] ?? 99) || tsMillis(a.recordedAt) - tsMillis(b.recordedAt)),
    [clips, unitOrder],
  )
  const itemKeys = useMemo(() => ordered.flatMap((c) => reviewItems(c).map((i) => `${c.docId}:${i.criterionId}`)), [ordered])
  const firstOpen = itemKeys.find((k) => {
    const [docId, id] = k.split(':')
    return !itemDecision(ordered.find((c) => c.docId === docId), id)
  })
  const currentKey = itemKeys.includes(activeKey) ? activeKey : firstOpen || itemKeys[0] || ''
  const clip = ordered.find((c) => c.docId === currentKey.split(':')[0]) || ordered[0]
  const { analysis, state: notesState } = useAnalysisIn(clip, lang)
  // Same criteria as the stored clip, with the AI's notes in the assessor's language.
  const items = clip ? reviewItems({ ...clip, analysis }) : []
  const activeItem = items.find((i) => `${clip.docId}:${i.criterionId}` === currentKey)
  const activeDecision = activeItem && itemDecision(clip, activeItem.criterionId)
  const language = profile?.language || 'en' // the worker's; `lang` is the assessor's
  const draft = composer?.key === currentKey ? composer : null
  const counts = itemCounts(ordered)
  const unit = clip && findUnit(clip.unitId)
  const targetItem = items.find((i) => i.target) || items[0]
  const decidedHere = clip ? items.filter((i) => itemDecision(clip, i.criterionId)).length : 0
  const approvedItem = { status: 'approved', reason: '', reasonCodes: [], workerMessage: '', workerLanguage: language }

  const { url, seek, videoProps } = usePlaybackLink(clip)

  // Keep the active criterion card in view inside the thread.
  // With the re-take form open, bring its buttons into view too.
  useEffect(() => {
    cardRefs.current[currentKey]?.scrollIntoView({ block: draft ? 'end' : 'nearest' })
  }, [currentKey, draft?.mode]) // eslint-disable-line react-hooks/exhaustive-deps

  async function checkHash() {
    const id = clip.docId
    setHashes((h) => ({ ...h, [id]: 'checking' }))
    try {
      const res = await fetch(await playbackUrlFor(clip)) // a new link: the one in the player may have run out
      if (!res.ok) throw new Error('Could not fetch the video')
      const blob = await res.blob()
      const result = (await sha256Hex(blob)) === clip.sha256 ? 'match' : 'changed'
      setHashes((h) => ({ ...h, [id]: result }))
    } catch {
      setHashes((h) => ({ ...h, [id]: 'error' }))
    }
  }

  // Save one decision (null = undo). Preview pages keep it in memory only.
  async function save(target, criterionId, item) {
    setBusy(true)
    try {
      let decision
      if (preview) {
        const all = { ...(target.decision?.items || {}) }
        if (item) all[criterionId] = { ...item, at: new Date().toISOString(), by: user.uid }
        else delete all[criterionId]
        decision = { ...target.decision, items: all }
      } else {
        decision = await decideItem(target, criterionId, item, user.uid)
      }
      setClips((list) => list.map((c) => (c.docId === target.docId ? { ...c, decision } : c)))
      setComposer(null)
      return true
    } catch (e) {
      setError(e)
      return false
    } finally {
      setBusy(false)
    }
  }

  const approve = () => activeItem && save(clip, activeItem.criterionId, approvedItem)
  const startReject = (key = currentKey) => {
    setActiveKey(key)
    setComposer({ key, mode: 'reject', codes: [], note: '', message: '', method: '' })
  }
  const edit = (patch) => setComposer((c) => ({ ...c, ...patch }))

  async function previewMessage() {
    setBusy(true)
    try {
      const r = await composeRetake({ codes: draft.codes, note: draft.note, criterion: activeItem.criterion, language, reasons: REJECT_REASONS })
      edit({ mode: 'preview', message: r.text, method: r.method })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const sendRetake = (message = draft.message) =>
    save(clip, activeItem.criterionId, {
      status: 'rejected',
      reason: englishReason(draft.codes, draft.note),
      reasonCodes: draft.codes,
      workerMessage: message.trim(),
      workerLanguage: language,
    })

  // Send straight away: write the worker's message (translated if needed) and save it.
  async function sendNow() {
    setBusy(true)
    let text = ''
    try {
      text = (await composeRetake({ codes: draft.codes, note: draft.note, criterion: activeItem.criterion, language, reasons: REJECT_REASONS })).text
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
    if (text.trim()) await sendRetake(text)
  }

  // Keyboard: J/K move, A approve, R reject. No animation on keyboard actions.
  useEffect(() => {
    function onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !itemKeys.length) return
      const key = e.key.toLowerCase()
      const idx = itemKeys.indexOf(currentKey)
      if (key === 'j' || key === 'k') {
        e.preventDefault()
        setActiveKey(itemKeys[key === 'j' ? Math.min(itemKeys.length - 1, idx + 1) : Math.max(0, idx - 1)])
      } else if (key === 'a' && !ownClips && activeItem && !activeDecision && !draft && !busy) {
        e.preventDefault()
        approve()
      } else if (key === 'r' && !ownClips && activeItem && !activeDecision && !draft) {
        e.preventDefault()
        startReject()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (!isAssessor) {
    return <AssessorOnly lang={lang} />
  }
  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  const name = profile?.name || uid.slice(0, 8)

  return (
    <div className="desk as-shell as-review-page" lang={lang}>
      <header className="as-topbar">
        <Link className="icon-btn" to={back} aria-label={x.back}><Icon name="chevron-left" size={18} /></Link>
        <span className="as-avatar lg" aria-hidden="true">{firstChar(name)}</span>
        <div className="as-who">
          <h1>{name}</h1>
          <p>
            <span className="as-ref">{candidateRef(uid)}</span>
            {profile && <> · {x.uses(d.languages[profile.language] || d.languages.en)} · {x.experience(profile.yearsExperience ?? '?')}</>}
          </p>
        </div>
        <div className="as-chips" aria-label={x.thisWorker}>
          <span className="as-chip brand"><b>{counts.pending}</b> {x.toReview}</span>
          <span className="as-chip success"><b>{counts.approved}</b> {x.approved}</span>
          <span className="as-chip warning"><b>{counts.rejected}</b> {x.sentBack}</span>
        </div>
        <span className="as-keys xsmall muted">
          <span className="kbd">J</span> <span className="kbd">K</span> {x.move} · <span className="kbd">A</span> {x.approve} · <span className="kbd">R</span> {x.sendBack}
        </span>
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
        <Link className="btn secondary sm" to={preview?.portfolio || `/export/${uid}`}>
          <Icon name="download" size={16} />{x.portfolioPdf}
        </Link>
        {!preview && apiEnabled && clips && profile && (
          <PortfolioApproval uid={uid} pending={counts.pending} clips={clips} trade={profile.trade} lang={lang} />
        )}
      </header>

      {error && (
        <div className="banner danger as-error" role="alert"><Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div></div>
      )}

      {!clips ? (
        <div className="as-review" aria-busy="true">
          <div className="skeleton" style={{ height: 380 }} />
          <div className="skeleton" style={{ height: 520 }} />
        </div>
      ) : !clip ? (
        <div className="as-empty">
          <span className="icon-orb" aria-hidden="true"><Icon name="video" size={26} /></span>
          <h2>{d.desk.noClips}</h2>
          <p className="muted small">{x.noClipsText}</p>
        </div>
      ) : (
        <div className="as-review">
          {/* Left: video, integrity, clip list */}
          <section className="as-left" aria-label={x.video}>
            <div className="as-player">
              {url ? (
                <video key={clip.docId} {...videoProps} controls playsInline preload="metadata" />
              ) : (
                <div className="as-novideo">
                  <Icon name="video" size={28} />
                  <span>{url === null ? `${x.noVideo}${clip.uploadError ? ` (${clip.uploadError})` : ''}` : d.loadingVideo}</span>
                </div>
              )}
            </div>
            <IntegritySummary lang={lang} key={clip.docId} clip={clip} hashCheck={hashes[clip.docId] || null} onCheckHash={url && clip.sha256 ? checkHash : null} />

            <div className="as-clips">
              <div className="as-clips-head">
                <h2 className="section-label">{d.desk.clips}</h2>
                <span className="count">{ordered.length}</span>
              </div>
              <ul>
                {ordered.map((c) => {
                  const crit = reviewItems(c).find((i) => i.target)?.criterion
                  return (
                    <li key={c.docId}>
                      <button
                        type="button"
                        aria-current={c.docId === clip.docId ? 'true' : undefined}
                        onClick={() => setActiveKey(`${c.docId}:${reviewItems(c)[0]?.criterionId}`)}
                      >
                        <span className="thumb" aria-hidden="true"><Icon name="play" size={14} /></span>
                        <span className="body">
                          <span className="title">{crit ? taskName(crit, lang) : c.criterionId}</span>
                          <span className="meta">{c.criterionId} · {clipRef(c)} · {fmtDay(c.recordedAt, lang)}</span>
                        </span>
                        <StatusPill status={rollup(c)} lang={lang} labels={d.status} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>

          {/* Right: what to decide for this clip */}
          <section className="as-panel" aria-label={x.reviewOf(clipRef(clip))}>
            <header className="as-panel-head">
              <p className="slot-kicker">
                {clipRef(clip)} · {unit?.id} {t(unit?.title, lang)} · {x.recorded(fmtDay(clip.recordedAt, lang))}
              </p>
              <h2>{targetItem ? taskText(targetItem.criterion, lang) : clip.criterionId}</h2>
              <div className="as-progress">
                <span className="bar" aria-hidden="true"><span style={{ width: `${items.length ? (decidedHere / items.length) * 100 : 0}%` }} /></span>
                <span className="xsmall muted num">{x.decided(decidedHere, items.length)}</span>
              </div>
            </header>

            <div className="as-panel-body" ref={threadRef}>
              <section className="as-block">
                <div className="as-block-head">
                  <h3 className="section-label"><Icon name="sparkle" size={14} /> {x.aiCheck}</h3>
                  <span className="xsmall muted">{x.adviceOnly}</span>
                </div>
                {notesState && <p className="xsmall muted" role="status">{x[notesState]}</p>}
                {isManipulated(clip.analysis) && (
                  <div className="banner danger" role="alert">
                    <Icon name="alert" size={20} />
                    <div className="body small">
                      <strong>{x.manipulated}</strong>
                      {analysis.manipulation_flags.map((f, i) => (
                        <div key={i} className="cluster">
                          {f.start && (
                            <button type="button" className="stamp" onClick={() => seek(toSeconds(f.start))}>
                              <Icon name="play" size={12} />{f.start}
                            </button>
                          )}
                          <span>{f.note}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <AnalysisView lang={lang} analysis={analysis} onSeek={seek} toSeconds={toSeconds} hideMatches />
              </section>

              <section className="as-block">
                <div className="as-block-head">
                  <h3 className="section-label">{x.toDecide}</h3>
                  <span className="xsmall muted">{x.inThisClip(items.length)}</span>
                </div>
                {ownClips && (
                  <div className="banner warning">
                    <Icon name="alert" size={20} />
                    <div className="body small">{x.ownClips}</div>
                  </div>
                )}
                <div className="as-crit-list">
                  {items.map((item) => {
                    const key = `${clip.docId}:${item.criterionId}`
                    const decision = itemDecision(clip, item.criterionId)
                    const isActive = key === currentKey
                    const form = composer?.key === key ? composer : null
                    return (
                      <div key={key} ref={(el) => { cardRefs.current[key] = el }}>
                        <CriterionCard lang={lang} item={item} decision={decision} active={isActive} onActivate={() => setActiveKey(key)} onSeek={seek}>
                          {decision ? (
                            <div className={`as-decision ${decision.status}`}>
                              <div className="as-decision-head">
                                <Icon name={decision.status === 'approved' ? 'check' : 'retake'} size={16} />
                                <b>{d.status[decision.status]}</b>
                                <span className="muted xsmall">{fmtDay(decision.at, lang)}</span>
                                {clip.decision?.items && !ownClips && (
                                  <button type="button" className="link xsmall" style={{ marginLeft: 'auto' }} disabled={busy} onClick={(e) => { e.stopPropagation(); save(clip, item.criterionId, null) }}>
                                    {x.change}
                                  </button>
                                )}
                              </div>
                              {decision.status === 'rejected' && (
                                <dl className="as-decision-body">
                                  <dt>{x.reason}</dt>
                                  <dd>{reasonIn(decision, lang)}</dd>
                                  {decision.workerMessage && decision.workerMessage.trim() !== reasonIn(decision, lang) && (
                                    <>
                                      <dt>{x.sentTo(name, d.languages[decision.workerLanguage] || d.languages.en)}</dt>
                                      <dd lang={decision.workerLanguage}>{decision.workerMessage}</dd>
                                    </>
                                  )}
                                </dl>
                              )}
                            </div>
                          ) : ownClips ? null : !form ? (
                            <div className="as-actions">
                              <button type="button" className="btn secondary sm" disabled={busy} onClick={(e) => { e.stopPropagation(); startReject(key) }}>
                                <Icon name="retake" size={16} />{x.sendBack}{isActive && <span className="kbd">R</span>}
                              </button>
                              <button type="button" className="btn success sm" disabled={busy} onClick={(e) => { e.stopPropagation(); setActiveKey(key); save(clip, item.criterionId, approvedItem) }}>
                                <Icon name="check" size={16} />{x.approve}{isActive && <span className="kbd on-dark">A</span>}
                              </button>
                            </div>
                          ) : form.mode === 'reject' ? (
                            <div className="as-form" onClick={(e) => e.stopPropagation()}>
                              <p className="as-form-label">{x.whatToChange}</p>
                              <div className="cluster">
                                {REJECT_REASONS.map((r) => (
                                  <button
                                    key={r.code}
                                    type="button"
                                    className="chip-pick"
                                    aria-pressed={form.codes.includes(r.code)}
                                    onClick={() => edit({ codes: form.codes.includes(r.code) ? form.codes.filter((c) => c !== r.code) : [...form.codes, r.code] })}
                                  >
                                    {d.reasons[r.code]}
                                  </button>
                                ))}
                              </div>
                              <textarea
                                className="textarea"
                                rows={2}
                                autoFocus
                                placeholder={x.note}
                                value={form.note}
                                onChange={(e) => edit({ note: e.target.value })}
                              />
                              <div className="as-form-row">
                                <button type="button" className="link small" onClick={() => setComposer(null)}>{d.cancel}</button>
                                <div className="cluster">
                                  <button type="button" className="btn secondary sm" disabled={busy || (!form.codes.length && !form.note.trim())} onClick={previewMessage}>
                                    <Icon name="eye" size={16} />{language !== lang ? x.previewIn(d.languages[language]) : x.preview}
                                  </button>
                                  <button type="button" className="btn danger sm" disabled={busy || (!form.codes.length && !form.note.trim())} onClick={sendNow}>
                                    <Icon name="send" size={16} />{busy ? d.sending : x.sendBack}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="as-form" onClick={(e) => e.stopPropagation()}>
                              <p className="as-form-label">
                                {x.message(name)}
                                {form.method === 'gemini' ? x.byGemini : form.method === 'untranslated' ? x.notByGemini : ''}
                              </p>
                              <textarea className="textarea" rows={3} lang={language} value={form.message} onChange={(e) => edit({ message: e.target.value })} />
                              <div className="as-form-row">
                                <button type="button" className="link small" onClick={() => edit({ mode: 'reject' })}>{workText(lang).common.back}</button>
                                <button type="button" className="btn danger sm" disabled={busy || !form.message.trim()} onClick={() => sendRetake()}>
                                  <Icon name="send" size={16} />{x.sendBack}
                                </button>
                              </div>
                            </div>
                          )}
                        </CriterionCard>
                      </div>
                    )
                  })}
                </div>
              </section>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

// The task in the assessor's language. The checklist's official wording is in English only, so the card has it too.
const taskName = (criterion, lang) => t(criterion.label, lang) || criterion.text
const taskText = (criterion, lang) => (lang !== 'en' && criterion.label?.[lang]) || criterion.text

function CriterionCard({ item, decision, active, onActivate, onSeek, lang, children }) {
  const d = deskText(lang)
  const x = d.review
  const { criterion, matches, target } = item
  return (
    <article
      className={`as-crit ${active ? 'is-active' : ''} ${decision ? `is-${decision.status}` : ''}`}
      onClick={onActivate}
    >
      <div className="as-crit-head">
        <button type="button" className="as-crit-id" onClick={onActivate} aria-pressed={active}>{criterion.id}</button>
        {target && <span className="pill pill-target no-dot">{x.askedFor}</span>}
        <span style={{ marginLeft: 'auto' }}>{decision ? <StatusPill status={decision.status} lang={lang} labels={d.status} /> : <span className="as-chip brand sm">{x.toReview}</span>}</span>
      </div>
      <p className="as-crit-text">{taskText(criterion, lang)}</p>
      {taskText(criterion, lang) !== criterion.text && (
        <details className="small muted as-official" onClick={(e) => e.stopPropagation()}>
          <summary>{x.official}</summary>
          <p lang="en">{criterion.text}</p>
        </details>
      )}
      <div className="as-evidence">
        <span className="as-evidence-label">{x.evidence}</span>
        {matches.length ? (
          matches.map((m, i) => (
            <div key={i} className="review-evidence">
              <button type="button" className="stamp" onClick={(e) => { e.stopPropagation(); onSeek(toSeconds(m.start)) }}>
                <Icon name="play" size={12} />
                {m.start}–{m.end}
              </button>
              <span className={`pill num pill-${m.strength === 'strong' ? 'covered' : 'weak'}`}>
                {workText(lang).check[m.strength] || m.strength} {Math.round((m.confidence || 0) * 100)}%
              </span>
              <span>{m.evidence}</span>
            </div>
          ))
        ) : (
          <p className="as-warn small"><Icon name="alert" size={14} /> {x.noEvidence}</p>
        )}
      </div>
      {children}
    </article>
  )
}

// Integrity in one line when every check passed; the full card opens on click.
// Uploads and any failed check always show the full card, so a problem can't be skimmed past.
function IntegritySummary({ clip, hashCheck, onCheckHash, lang }) {
  const x = deskText(lang).proof
  const q = clip.analysis?.quality || {}
  const sc = clip.serverChecks
  const inApp = clip.verified && clip.source === 'in-app'
  const failed = !inApp || !q.spoken_code_match || q.continuity === 'cut_suspected' || isManipulated(clip.analysis) ||
    !sc || !sc.hashMatches || !sc.withinTimeWindow || hashCheck === 'changed'
  const badge = <IntegrityBadge lang={lang} clip={clip} hashCheck={hashCheck} onCheckHash={onCheckHash} />
  if (failed) return badge
  return (
    <details className="as-integrity">
      <summary>
        <Icon name="shield" size={16} />
        <span><b>{x.inApp}</b> · {x.allPassed}{hashCheck === 'match' ? ` · ${x.hashMatches}` : ''}</span>
        <span className="more">{x.details}</span>
      </summary>
      {badge}
    </details>
  )
}
