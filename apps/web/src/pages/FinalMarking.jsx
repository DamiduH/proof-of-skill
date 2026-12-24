import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { differingUnits, t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar } from '../lib/assessor'
import { checklistFor, unitCriteria } from '../lib/checklist'
import { submittedClipsFor } from '../lib/clips'
import { playbackUrlFor } from '../lib/evidence'
import { LANGUAGE_NAMES } from '../lib/gemini'
import { finalsClient, slotDay, slotTime } from '../lib/rpl'
import Icon from '../components/Icon'
import { AssessorOnly } from './Finals'

const MARK = { competent: 'Competent', 'not-yet': 'Not yet' }
const POLL_MS = 8000

// One final assessment. Left: the footage and the face photo to compare. Right: this assessor's own sheet.
// The other sheet appears only after both are sent; then the units that differ are settled together.
// The call is simulated: the worker's own filmed tasks play in its place.
// `preview` (dev-only /preview/final-mark): { id, clips, back }, with a sample `client`.
export default function FinalMarking({ client = finalsClient, preview = null }) {
  const params = useParams()
  const id = preview?.id || params.id
  const { claims } = useAuth()
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [final, setFinal] = useState(null)
  const [marks, setMarks] = useState({})
  const [clips, setClips] = useState(preview?.clips || [])
  const [unitId, setUnitId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const show = (f) => { setFinal(f); if (f.mine) setMarks(f.mine) }
  const load = () => client.get(id).then(show).catch((e) => setError(e.message))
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

  if (!isAssessor) return <AssessorOnly />

  async function act(send) {
    setBusy(true)
    setError('')
    try {
      const f = await send()
      show(f)
      if (f.theirs) setUnitId(differingUnits(f.mine, f.theirs)[0] || '')
    } catch (e) {
      setError(e.message || String(e))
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
    <div className="desk as-shell as-review-page">
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/finals'} aria-label="Back to final assessments"><Icon name="chevron-left" size={18} /></Link>
        {final && (
          <>
            <span className="as-avatar lg" aria-hidden="true">{firstChar(final.fullName)}</span>
            <div className="as-who">
              <h1>{final.fullName}</h1>
              <p>Final assessment · {t(checklistFor(final.trade).trade.name, 'en')} · {slotDay(final.slot)}, {slotTime(final.slot)} · Speaks {LANGUAGE_NAMES[final.language]}</p>
            </div>
          </>
        )}
        <span className="pill pill-neutral no-dot" style={{ marginLeft: 'auto' }}>Simulation</span>
      </header>

      {error && (
        <div className="banner danger as-error" role="alert">
          <Icon name="alert" size={20} /><div className="body small">{error}</div>
          <button type="button" className="btn secondary sm" onClick={() => { setError(''); load() }}>Reload</button>
        </div>
      )}

      {!final ? (
        !error && <div className="as-review" aria-busy="true"><div className="skeleton" style={{ height: 380 }} /><div className="skeleton" style={{ height: 520 }} /></div>
      ) : !seated ? (
        <div className="as-empty">
          <span className="icon-orb" aria-hidden="true"><Icon name="users" size={26} /></span>
          <h2>{final.seatsTaken < 2 ? 'Join as an assessor' : 'Two assessors have already joined'}</h2>
          <p className="muted small">{final.seatsTaken < 2 ? `You mark every unit on your own. You see the other assessor’s marks after you both send. ${final.seatsTaken} of 2 joined.` : 'Only they can see and mark this final assessment.'}</p>
          {final.seatsTaken < 2 && <button type="button" className="btn dark" disabled={busy} onClick={() => act(() => client.join(id))}>Join</button>}
        </div>
      ) : (
        <div className="as-review">
          <section className="as-left" aria-label="Footage">
            <Footage key={unit.id} clip={clips.find((c) => c.unitId === unit.id && c.decision?.status === 'approved') || clips.find((c) => c.unitId === unit.id)} />
            <p className="xsmall muted fa-note">The worker’s filmed task for this unit plays here in place of the live call.</p>
            {!final.result && <Face key={String(final.hasFace)} load={final.hasFace ? () => client.faceUrl(id) : null} />}
          </section>

          <section className="as-panel" aria-label="Marking sheet">
            <header className="as-panel-head">
              <p className="slot-kicker">{final.result ? 'Result' : final.theirs ? 'Both sheets sent' : 'Your marking sheet'}</p>
              <h2>
                {final.result ? (final.result.outcome === 'competent' ? 'Competent' : 'Not yet competent')
                  : final.theirs ? `You differ on ${differ.length} unit${differ.length === 1 ? '' : 's'}`
                    : final.mine ? 'Marks sent. Waiting for the other assessor' : 'Mark every unit'}
              </h2>
              {!final.mine && (
                <div className="as-progress">
                  <span className="bar" aria-hidden="true"><span style={{ width: `${(markedCount / units.length) * 100}%` }} /></span>
                  <span className="xsmall muted num">{markedCount} of {units.length} marked</span>
                </div>
              )}
              {final.theirs && !final.result && <p className="small muted">Talk it over. Either of you can change your mark on these units.</p>}
            </header>
            <div className="as-panel-body" key={final.state}>
              <ol className="as-crit-list fa-units">
                {listed.map((u) => {
                  const isDiffer = differ.includes(u.id)
                  return (
                    <li key={u.id} className={`as-crit ${u.id === unit.id ? 'is-active' : ''} ${isDiffer ? 'fa-differ' : ''}`}>
                      <button type="button" className="fa-unit" aria-expanded={u.id === unit.id} onClick={() => setUnitId(u.id)}>
                        <span>{t(u.title, 'en')}</span>
                        {isDiffer && <span className="pill pill-warning">Differs</span>}
                      </button>
                      {u.id === unit.id && <ul className="lines compact small muted">{unitCriteria(u.id, false).map((c) => <li key={c.id}>{c.text}</li>)}</ul>}
                      {canMark(u.id) ? (
                        <div className="segmented sm" role="group" aria-label={`Your mark for ${t(u.title, 'en')}`}>
                          {Object.entries(MARK).map(([value, label]) => (
                            <button key={value} type="button" aria-pressed={marks[u.id] === value} onClick={() => { setUnitId(u.id); setConfirming(false); setMarks((m) => ({ ...m, [u.id]: value })) }}>{label}</button>
                          ))}
                        </div>
                      ) : null}
                      {(!canMark(u.id) || final.theirs) && (
                        <p className="small fa-marks">
                          <span>{final.theirs && !final.result ? `You sent: ${MARK[final.mine[u.id]]}` : MARK[(final.result?.units || final.mine)[u.id]]}</span>
                          {final.theirs && !final.result && <span>Other assessor: {MARK[final.theirs[u.id]]}</span>}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
              {final.result ? (
                <p className="small muted">{final.result.outcome === 'competent' ? 'You both marked every unit Competent. The worker can open a sample certificate.' : 'The worker sees which units they passed and what to practise.'}</p>
              ) : (!final.mine || changed) && (
                <div className="as-actions of-actions">
                  {confirming ? (
                    <>
                      <span className="small muted">{final.mine ? 'If you now agree on every unit, this becomes the result.' : 'You can’t change these unless you two differ.'}</span>
                      <button type="button" className="link small" onClick={() => setConfirming(false)}>Cancel</button>
                      <button type="button" className="btn success sm" disabled={busy} onClick={() => act(() => client.send(id, marks))}><Icon name="send" size={16} />{busy ? 'Sending…' : 'Yes, send'}</button>
                    </>
                  ) : (
                    <button type="button" className="btn dark sm" disabled={markedCount < units.length} onClick={() => setConfirming(true)}>{final.mine ? 'Send my change' : 'Send my marks'}</button>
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

function Footage({ clip }) {
  const [url, setUrl] = useState(clip?.videoUrl)
  useEffect(() => {
    if (!clip || clip.videoUrl) return
    let active = true
    playbackUrlFor(clip).then((u) => { if (active) setUrl(u) }).catch(() => { if (active) setUrl(null) })
    return () => { active = false }
  }, [clip])
  return (
    <div className="as-player">
      {url ? <video src={url} controls playsInline preload="metadata" />
        : <div className="as-novideo"><Icon name="video" size={28} /><span>{!clip ? 'No filmed task for this unit' : url === null ? 'This video could not be opened' : 'Loading video…'}</span></div>}
    </div>
  )
}

function Face({ load }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => { if (load) load().then(setUrl).catch(() => setFailed(true)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="as-clips fa-face">
      {url && !failed ? <img src={url} alt="Face from the National Identity Card" onError={() => setFailed(true)} /> : <span className="icon-tile soft" aria-hidden="true"><Icon name="user" /></span>}
      <div>
        <h2 className="section-label">Is this the same person?</h2>
        <p className="small muted">
          {!load ? 'There is no face photo yet. Ask the worker to show the front of their NIC, and don’t record it.'
            : failed ? 'The photo could not be opened. Reload the page to try again.'
              : 'Compare the video with this photo from their NIC. No computer check was made.'}
        </p>
      </div>
    </section>
  )
}
