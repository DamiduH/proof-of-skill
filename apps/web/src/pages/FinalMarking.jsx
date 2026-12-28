import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { differingUnits, t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar } from '../lib/assessor'
import { checklistFor, unitCriteria } from '../lib/checklist'
import { submittedClipsFor } from '../lib/clips'
import { finalsClient, slotDay, slotTime } from '../lib/rpl'
import { usePlaybackLink } from '../lib/usePlaybackLink'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import Icon from '../components/Icon'
import { AssessorOnly } from './Finals'

const POLL_MS = 8000

// One final assessment. Left: the footage and the face photo to compare. Right: this assessor's own sheet.
// The other sheet appears only after both are sent; then the units that differ are settled together.
// The call is simulated: the worker's own filmed tasks play in its place.
// `preview` (dev-only /preview/final-mark): { id, clips, back }, with a sample `client`.
export default function FinalMarking({ client = finalsClient, preview = null }) {
  const params = useParams()
  const id = preview?.id || params.id
  const { claims } = useAuth()
  const [lang, chooseLang] = useDeskLanguage()
  const d = deskText(lang)
  const x = d.marking
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [final, setFinal] = useState(null)
  const [marks, setMarks] = useState({})
  const [clips, setClips] = useState(preview?.clips || [])
  const [unitId, setUnitId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const show = (f) => { setFinal(f); if (f.mine) setMarks(f.mine) }
  const load = () => client.get(id).then(show).catch((e) => setError(e))
  useEffect(() => { if (isAssessor) load() }, [id, isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps

  const uid = final?.uid
  const seated = final?.seated
  useEffect(() => {
    if (preview || !uid || !seated) return
    submittedClipsFor(uid).then(setClips).catch(() => {}) // the sheet works without footage
  }, [uid, seated, preview])

  // Waiting for the other assessor: look again now and then. A failed look is simply tried again.
  // While marks differ, don't refresh over a change this assessor has started.
  const changed = Boolean(final?.mine) && differingUnits(final.mine, marks).length > 0
  const polling = Boolean(seated && final.mine && !final.result && !changed && !busy)
  useEffect(() => {
    if (!polling) return
    let active = true
    const timer = setInterval(() => client.get(id).then((f) => { if (active) show(f) }).catch(() => {}), POLL_MS)
    return () => { active = false; clearInterval(timer) }
  }, [polling, id, client])

  if (!isAssessor) return <AssessorOnly lang={lang} />
  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  async function act(send) {
    setBusy(true)
    setError('')
    try {
      const f = await send()
      show(f)
      if (f.theirs) setUnitId(differingUnits(f.mine, f.theirs)[0] || '')
    } catch (e) {
      setError(e)
    }
    setConfirming(false)
    setBusy(false)
  }

  const units = final ? checklistFor(final.trade).units : []
  const unit = units.find((u) => u.id === unitId) || units[0]
  const differ = final?.theirs ? differingUnits(final.mine, final.theirs) : []
  // Units that differ come first: they are all that is left to settle.
  const listed = final?.result ? units : [...units].sort((a, b) => differ.includes(b.id) - differ.includes(a.id))
  const markedCount = units.filter((u) => marks[u.id]).length
  const canMark = (u) => seated && !final.result && (!final.mine || differ.includes(u))

  return (
    <div className="desk as-shell as-review-page" lang={lang}>
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/finals'} aria-label={x.back}><Icon name="chevron-left" size={18} /></Link>
        {final && (
          <>
            <span className="as-avatar lg" aria-hidden="true">{firstChar(final.fullName)}</span>
            <div className="as-who">
              <h1>{final.fullName}</h1>
              <p>{x.final} · {t(checklistFor(final.trade).trade.name, lang)} · {slotDay(final.slot, lang)}, {slotTime(final.slot, lang)} · {d.review.uses(d.languages[final.language])}</p>
            </div>
          </>
        )}
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
        <span className="pill pill-neutral no-dot">{d.simulation}</span>
      </header>

      {error && (
        <div className="banner danger as-error" role="alert">
          <Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div>
          <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>{d.reload}</button>
        </div>
      )}

      {!final ? (
        !error && <div className="as-review" aria-busy="true"><div className="skeleton" style={{ height: 380 }} /><div className="skeleton" style={{ height: 520 }} /></div>
      ) : !seated ? (
        <div className="as-empty">
          <span className="icon-orb" aria-hidden="true"><Icon name="users" size={26} /></span>
          <h2>{final.seatsTaken < 2 ? x.joinTitle : x.fullTitle}</h2>
          <p className="muted small">{final.seatsTaken < 2 ? `${x.joinText} ${d.finals.joinedCount(final.seatsTaken)}.` : x.fullText}</p>
          {final.seatsTaken < 2 && <button type="button" className="btn dark" disabled={busy} onClick={() => act(() => client.join(id))}>{x.join}</button>}
        </div>
      ) : (
        <div className="as-review">
          <section className="as-left" aria-label={x.footage}>
            <Footage lang={lang} key={unit.id} clip={clips.find((c) => c.unitId === unit.id && c.decision?.status === 'approved') || clips.find((c) => c.unitId === unit.id)} />
            <p className="xsmall muted fa-note">{x.footageNote}</p>
            {!final.result && <Face lang={lang} key={String(final.hasFace)} load={final.hasFace ? () => client.faceUrl(id) : null} />}
          </section>

          <section className="as-panel" aria-label={x.sheet}>
            <header className="as-panel-head">
              <p className="slot-kicker">{final.result ? x.result : final.theirs ? x.bothSent : x.yourSheet}</p>
              <h2>
                {final.result ? d.finals.state[final.result.outcome]
                  : final.theirs ? x.differOn(differ.length)
                    : final.mine ? x.waiting : x.markAll}
              </h2>
              {!final.mine && (
                <div className="as-progress">
                  <span className="bar" aria-hidden="true"><span style={{ width: `${(markedCount / units.length) * 100}%` }} /></span>
                  <span className="xsmall muted num">{x.marked(markedCount, units.length)}</span>
                </div>
              )}
              {final.theirs && !final.result && <p className="small muted">{x.talk}</p>}
            </header>
            <div className="as-panel-body" key={final.state}>
              <ol className="as-crit-list fa-units">
                {listed.map((u) => {
                  const isDiffer = differ.includes(u.id)
                  return (
                    <li key={u.id} className={`as-crit ${u.id === unit.id ? 'is-active' : ''} ${isDiffer ? 'fa-differ' : ''}`}>
                      <button type="button" className="fa-unit" aria-expanded={u.id === unit.id} onClick={() => setUnitId(u.id)}>
                        <span>{t(u.title, lang)}</span>
                        {isDiffer && <span className="pill pill-warning">{x.differs}</span>}
                      </button>
                      {u.id === unit.id && <ul className="lines compact small muted">{unitCriteria(u.id, false).map((c) => <li key={c.id}>{(lang !== 'en' && c.label?.[lang]) || c.text}</li>)}</ul>}
                      {canMark(u.id) ? (
                        <div className="segmented sm" role="group" aria-label={x.yourMark(t(u.title, lang))}>
                          {Object.entries(x.mark).map(([value, label]) => (
                            <button key={value} type="button" aria-pressed={marks[u.id] === value} onClick={() => { setUnitId(u.id); setConfirming(false); setMarks((m) => ({ ...m, [u.id]: value })) }}>{label}</button>
                          ))}
                        </div>
                      ) : null}
                      {(!canMark(u.id) || final.theirs) && (
                        <p className="small fa-marks">
                          <span>{final.theirs && !final.result ? x.youSent(x.mark[final.mine[u.id]]) : x.mark[(final.result?.units || final.mine)[u.id]]}</span>
                          {final.theirs && !final.result && <span>{x.other(x.mark[final.theirs[u.id]])}</span>}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
              {final.result ? (
                <p className="small muted">{final.result.outcome === 'competent' ? x.allCompetent : x.someNotYet}</p>
              ) : (!final.mine || changed) && (
                <div className="as-actions of-actions">
                  {confirming ? (
                    <>
                      <span className="small muted">{final.mine ? x.ifAgree : x.cantChange}</span>
                      <button type="button" className="link small" onClick={() => setConfirming(false)}>{d.cancel}</button>
                      <button type="button" className="btn success sm" disabled={busy} onClick={() => act(() => client.send(id, marks))}><Icon name="send" size={16} />{busy ? d.sending : x.yesSend}</button>
                    </>
                  ) : (
                    <button type="button" className="btn dark sm" disabled={markedCount < units.length} onClick={() => setConfirming(true)}>{final.mine ? x.sendChange : x.sendMarks}</button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function Footage({ clip, lang }) {
  const d = deskText(lang)
  const { url, videoProps } = usePlaybackLink(clip)
  return (
    <div className="as-player">
      {url ? <video {...videoProps} controls playsInline preload="metadata" />
        : <div className="as-novideo"><Icon name="video" size={28} /><span>{!clip ? d.marking.noFootage : url === null ? d.marking.videoFailed : d.loadingVideo}</span></div>}
    </div>
  )
}

function Face({ load, lang }) {
  const x = deskText(lang).marking
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => { if (load) load().then(setUrl).catch(() => setFailed(true)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="as-clips fa-face">
      {url && !failed ? <img src={url} alt={x.faceAlt} onError={() => setFailed(true)} /> : <span className="icon-tile soft" aria-hidden="true"><Icon name="user" /></span>}
      <div>
        <h2 className="section-label">{x.same}</h2>
        <p className="small muted">
          {!load ? x.noFace
            : failed ? x.faceFailed
              : x.compare}
        </p>
      </div>
    </section>
  )
}
