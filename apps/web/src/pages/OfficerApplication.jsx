import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { birthDateFromNic, DOCUMENT_REASONS, DOCUMENTS, OPTIONAL_DOCUMENTS, reasonsFor, t, TEST_REASONS } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { checklistFor } from '../lib/checklist'
import { candidateRef, firstChar, fmtDay } from '../lib/assessor'
import { LANGUAGE_NAMES } from '../lib/gemini'
import { officerClient } from '../lib/rpl'
import { usePlaybackLink } from '../lib/usePlaybackLink'
import AnswerAudio from '../components/AnswerAudio'
import FaceCrop from '../components/FaceCrop'
import Icon from '../components/Icon'
import { OfficerOnly } from './Officer'

const WORK = {
  'own-account': 'Works for themselves', 'business-owner': 'Owns a business', contract: 'Contract worker',
  employee: 'Employee', returned: 'Returned from abroad',
}
const FLAGS = {
  'left-app': (f) => `Left the app${f.seconds ? ` for ${f.seconds} second${f.seconds === 1 ? '' : 's'}` : ''}`,
  'camera-stopped': () => 'The camera stopped',
  'no-recording': () => 'The camera recording was not saved',
  quit: () => 'Left the test before the end',
}
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const clock = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** The typed details an officer compares with each document. */
function detailsFor(type, a) {
  const nic = type === 'nic'
  return [
    ['Full name', a.fullName],
    nic && ['NIC number', a.nic],
    nic && ['Date of birth', day(a.birthDate)],
    ['Address', `${a.address} (${a.district})`],
    !nic && ['Trade', t(checklistFor(a.trade).trade.name, 'en')],
    !nic && ['Works as', WORK[a.workType]],
    !nic && ['Experience', `${a.yearsExperience} years, since ${a.startYear}`],
    type === 'nvq-certificate' && ['Certificate', `NVQ Level ${a.heldLevel}`],
  ].filter(Boolean)
}

// One application. Left: the photo or test recording, and the list of things to check.
// Right: what to compare it with, then the decision. The officer decides; nothing is sent to AI.
// `preview` (dev-only /preview/officer-*): { uid, back }, with a sample `client`.
export default function OfficerApplication({ client = officerClient, preview = null }) {
  const params = useParams()
  const uid = preview?.uid || params.uid
  const { claims } = useAuth()
  const isOfficer = Boolean(preview) || claims.tvec_officer === true
  const [data, setData] = useState(null)
  const [picked, setPicked] = useState('')
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = () => {
    setError('')
    setStale(false)
    return client.get(uid).then(setData).catch((e) => setError(e.message))
  }
  useEffect(() => { if (isOfficer) load() }, [uid, isOfficer]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOfficer) return <OfficerOnly />

  const a = data?.application
  const test = data?.test
  const items = a
    ? [
        ...a.route.documents.map((type) => ({ key: type, title: DOCUMENTS[type].title.en, icon: 'doc', status: documentStatus(type, a.documents[type]) })),
        ...(a.route.needsKnowledgeTest || test ? [{ key: 'test', title: 'Knowledge test', icon: 'mic', status: testStatus(test) }] : []),
      ]
    : []
  const active = items.find((i) => i.key === picked) || items.find((i) => i.status.id === 'waiting') || items[0]
  const left = items.filter((i) => i.status.id === 'waiting').length

  async function decide(send) {
    setBusy(true)
    setError('')
    // Stay on this item, so the officer sees their decision instead of jumping to the next one.
    setPicked(active.key)
    try {
      setData(await send())
      return true
    } catch (e) {
      setError(e.message || String(e))
      setStale(['photo_replaced', 'details_changed', 'newer_test', 'marks_changed', 'assessor_first'].includes(e.code))
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="desk as-shell as-review-page">
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/officer'} aria-label="Back to applications"><Icon name="chevron-left" size={18} /></Link>
        {a && (
          <>
            <span className="as-avatar lg" aria-hidden="true">{firstChar(a.fullName)}</span>
            <div className="as-who">
              <h1>{a.fullName}</h1>
              <p><span className="as-ref">{candidateRef(uid)}</span> · {t(checklistFor(a.trade).trade.name, 'en')} · {a.route.level ? `NVQ Level ${a.route.level}` : 'No level open yet'} · Speaks {LANGUAGE_NAMES[a.language]}</p>
            </div>
            <div className="as-chips"><span className={`as-chip ${left ? 'brand' : 'success'}`}><b>{left}</b> to check</span></div>
          </>
        )}
      </header>

      {error && (
        <div className="banner danger as-error" role="alert">
          <Icon name="alert" size={20} />
          <div className="body small">{error}</div>
          {(stale || !data) && <button type="button" className="btn secondary sm" onClick={load}>{stale ? 'Reload' : 'Try again'}</button>}
        </div>
      )}

      {!data ? (
        !error && (
          <div className="as-review" aria-busy="true">
            <div className="skeleton" style={{ height: 380 }} />
            <div className="skeleton" style={{ height: 520 }} />
          </div>
        )
      ) : !active ? (
        <div className="as-empty">
          <span className="icon-orb" aria-hidden="true"><Icon name="clock" size={26} /></span>
          <h2>Nothing to check yet</h2>
          <p className="muted small">{t(a.route.reason, 'en')}</p>
        </div>
      ) : (
        <div className="as-review">
          <section className="as-left" aria-label="Evidence">
            {active.key === 'test'
              ? <Recording key={test?.attemptId || 'none'} id={test?.hasRecording ? test.attemptId : null} load={() => client.recordingLink(uid, test.attemptId)} empty={test?.recordingsDeleted ? 'Deleted after the final result, as the privacy policy says.' : test ? 'The camera recording was not saved.' : 'Not taken yet'} />
              : <Photo key={`${active.key}${a.documents[active.key]?.uploadedAt}`} alt={active.title} load={a.documents[active.key] ? () => client.documentLink(uid, active.key) : null} empty="Not added yet" />}
            <div className="as-clips">
              <div className="as-clips-head"><h2 className="section-label">To check</h2><span className="count">{items.length}</span></div>
              <ul>
                {items.map((i) => (
                  <li key={i.key}>
                    <button type="button" aria-current={i.key === active.key ? 'true' : undefined} onClick={() => setPicked(i.key)}>
                      <span className="icon-tile soft sm" aria-hidden="true"><Icon name={i.icon} size={18} /></span>
                      <span className="body"><span className="title">{i.title}</span><span className="meta">{i.status.meta}</span></span>
                      <span className={`pill pill-${i.status.pill}`}>{i.status.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {active.key === 'test' ? (
            <TestPanel
              key={`test${test?.attemptId}`} test={test} lang={a.language} busy={busy}
              answerLink={(n) => client.answerLink(uid, test.attemptId, n)}
              onDecide={(body) => decide(() => client.decideTest(uid, test.attemptId, body))}
            />
          ) : (
            <DocumentPanel
              key={active.key} type={active.key} title={active.title} application={a} busy={busy} faceAt={data.faceAt}
              loadPhoto={() => client.documentLink(uid, 'nic')} onSaveFace={(blob) => decide(() => client.saveFace(uid, blob))}
              onDecide={(body) => decide(() => client.decideDocument(uid, active.key, { ...body, uploadedAt: a.documents[active.key].uploadedAt, updatedAt: data.updatedAt }))}
            />
          )}
        </div>
      )}
    </div>
  )
}

const STATUS = {
  accepted: { id: 'done', text: 'Accepted', pill: 'approved' },
  approved: { id: 'done', text: 'Approved', pill: 'approved' },
  again: { id: 'again', text: 'Sent back', pill: 'warning' },
  assessor: { id: 'assessor', text: 'With an assessor', pill: 'missing' },
  waiting: { id: 'waiting', text: 'To check', pill: 'info' },
}
function documentStatus(type, doc) {
  if (!doc) return { id: 'missing', text: OPTIONAL_DOCUMENTS.includes(type) ? 'Optional' : 'Not added', pill: 'missing', meta: OPTIONAL_DOCUMENTS.includes(type) ? 'Only if the worker has one' : 'Waiting for the worker' }
  return { ...STATUS[doc.review?.decision || 'waiting'], meta: `Added ${fmtDay(doc.uploadedAt)}` }
}
function testStatus(test) {
  if (!test) return { id: 'missing', text: 'Not taken', pill: 'missing', meta: 'Waiting for the worker' }
  return { ...STATUS[test.review?.decision || (test.checkedAt ? 'waiting' : 'assessor')], meta: `${test.marks} of ${test.outOf} marks · ${fmtDay(test.finishedAt)}` }
}

/** The camera recording of the test. Its link is renewed while the officer watches. */
function Recording({ id, load, empty }) {
  const { url, reload, videoProps } = usePlaybackLink(id && { docId: id }, load)
  return (
    <div className="as-player">
      {url ? <video {...videoProps} controls playsInline preload="metadata" />
        : <NoFile icon="video" text={!id ? empty : url === null ? 'This recording could not be opened.' : 'Loading…'} onRetry={id && url === null ? reload : null} />}
    </div>
  )
}

/** The photo of a document, through a short-lived link fetched when it is opened. */
function Photo({ load, empty, alt }) {
  const [link, setLink] = useState(null) // { url, until }
  const [error, setError] = useState('')
  const fetchLink = () => load().then((l) => {
    const got = { url: l.url, until: Date.now() + l.expiresInSec * 1000 }
    setLink(got)
    return got
  })
  const open = () => { setError(''); fetchLink().catch((e) => setError(e.message || String(e))) }
  useEffect(() => { if (load) open() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The photo stays on screen after its link has run out, so full size may need a new one.
  // The tab opens first: browsers block one that opens after waiting for the server.
  function openFull(e) {
    if (Date.now() < link.until - 5000) return
    e.preventDefault()
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    fetchLink().then((l) => { if (tab) tab.location.href = l.url }).catch((err) => { tab?.close(); setLink(null); setError(err.message || String(err)) })
  }
  return (
    <div className="as-player of-photo">
      {link ? (
        <>
          <img src={link.url} alt={alt} onError={() => { setLink(null); setError('This file could not be shown.') }} />
          <a className="btn secondary sm of-full" href={link.url} target="_blank" rel="noreferrer" onClick={openFull}><Icon name="eye" size={16} />Full size</a>
        </>
      ) : <NoFile icon="doc" text={!load ? empty : error || 'Loading…'} onRetry={error ? open : null} />}
    </div>
  )
}

function NoFile({ icon, text, onRetry }) {
  return (
    <div className="as-novideo">
      <Icon name={icon} size={28} />
      <span>{text}</span>
      {onRetry && <button type="button" className="btn secondary sm" onClick={onRetry}>Open again</button>}
    </div>
  )
}

function DocumentPanel({ type, title, application: a, busy, faceAt, loadPhoto, onSaveFace, onDecide }) {
  const doc = a.documents[type]
  const fromNic = type === 'nic' ? birthDateFromNic(a.nic) : null
  return (
    <section className="as-panel" aria-label={title}>
      <header className="as-panel-head">
        <p className="slot-kicker">Document{doc ? ` · Added ${fmtDay(doc.uploadedAt)}` : ''}</p>
        <h2>{title}</h2>
      </header>
      <div className="as-panel-body">
        <section className="as-block">
          <div className="as-block-head">
            <h3 className="section-label">Does it match what the worker typed?</h3>
          </div>
          <dl className="of-facts">
            {detailsFor(type, a).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {fromNic && fromNic !== a.birthDate && (
            <p className="as-warn small"><Icon name="alert" size={16} />The NIC number gives a birth date of {day(fromNic)}, not {day(a.birthDate)}.</p>
          )}
          {type === 'gn-certificate' && <p className="small muted">It needs the Grama Niladhari’s signature and the Divisional Secretariat’s countersignature.</p>}
        </section>
        {doc && <Decision review={doc.review} yes="accepted" yesText="Accept" noText="Ask for it again" reasons={reasonsFor(type)} texts={DOCUMENT_REASONS} lang={a.language} busy={busy} onDecide={onDecide} />}
        {type === 'nic' && doc?.review?.decision === 'accepted' && <FaceCrop key={doc.uploadedAt} load={loadPhoto} savedAt={faceAt} busy={busy} onSave={onSaveFace} />}
      </div>
    </section>
  )
}

function TestPanel({ test, lang, busy, answerLink, onDecide }) {
  if (!test) {
    return (
      <section className="as-panel" aria-label="Knowledge test">
        <header className="as-panel-head"><h2>Knowledge test</h2></header>
        <div className="as-panel-body"><p className="muted small">The worker has not finished a test yet.</p></div>
      </section>
    )
  }
  return (
    <section className="as-panel" aria-label="Knowledge test">
      <header className="as-panel-head">
        <p className="slot-kicker">Knowledge test · {fmtDay(test.finishedAt)}, {clock(test.startedAt)}–{clock(test.finishedAt)}</p>
        <p className="progress-big"><b>{test.marks}</b><span>of {test.outOf} marks {test.checkedAt ? 'from an assessor' : 'from the AI check'}</span></p>
      </header>
      <div className="as-panel-body">
        <section className="as-block">
          <h3 className="section-label">In the recording</h3>
          <ul className="of-checks">
            <li><Icon name="hash" size={18} /><span>The worker should read out <b className="num">{test.spokenCode}</b> at the start.</span></li>
            <li><Icon name="user" size={18} /><span>Compare the face with the NIC photo yourself.</span></li>
            {test.flags.map((f, i) => <li key={i} className="is-flag"><Icon name="alert" size={18} /><span>{FLAGS[f.type](f)}, at {clock(f.at)}</span></li>)}
            {!test.flags.length && <li><Icon name="check" size={18} /><span>The worker stayed in the app.</span></li>}
          </ul>
        </section>

        <section className="as-block">
          <div className="as-block-head">
            <h3 className="section-label">{!test.checkedAt && <Icon name="sparkle" size={14} />} {test.checkedAt ? 'Answers and the assessor’s marks' : 'Answers and AI check'}</h3>
            <span className="xsmall muted">{test.checkedAt ? `Checked ${fmtDay(test.checkedAt)}. You decide.` : 'Advice only. You decide.'}</span>
          </div>
          <ol className="of-answers">
            {test.answers.map((x, n) => (
              <li key={n} className="as-crit">
                <div className="spread"><strong lang={lang}>{x.question}</strong><span className="num">{x.marks}/{x.outOf}</span></div>
                {lang !== 'en' && <p className="small muted">{x.questionEn}</p>}
                <p className="of-said" lang={x.transcript ? lang : undefined}>{x.transcript ? `“${x.transcript}”` : x.hasAudio ? 'The AI heard nothing.' : 'No answer'}</p>
                {x.hasAudio && <AnswerAudio id={`${test.attemptId}-${n}`} load={() => answerLink(n)} text={{ listen: 'Listen to the answer', opening: 'Opening…', failed: 'Could not play. Try again', label: `Answer ${n + 1}` }} />}
                <ul className="of-points">
                  {x.points.map((p) => (
                    <li key={p.point} className={p.covered ? 'is-covered' : ''}>
                      <Icon name={p.covered ? 'check' : 'minus'} size={16} />
                      <span>{p.point}<span className="sr-only">{p.covered ? ' (covered)' : ' (not covered)'}</span>{p.covered !== Boolean(p.quote) && <span className="xsmall muted"> · {p.covered ? 'added' : 'removed'} by the assessor</span>}</span>
                    </li>
                  ))}
                </ul>
                {x.marks !== x.aiMarks && <p className="xsmall muted">The AI gave {x.aiMarks} of {x.outOf}.</p>}
                {x.points.length > x.outOf && <p className="xsmall muted">Any {x.outOf} of these points earn full marks.</p>}
              </li>
            ))}
          </ol>
        </section>
        {!test.checkedAt && !test.review && <p className="small muted">An assessor checks these answers first. Then you can approve the test. You can ask for a new test now.</p>}
        <Decision review={test.review} canAccept={Boolean(test.checkedAt)} yes="approved" yesText="Approve the test" noText="Ask for a new test" reasons={Object.keys(TEST_REASONS)} texts={TEST_REASONS} lang={lang} busy={busy} onDecide={(body) => onDecide(body.decision === 'approved' ? { ...body, checkedAt: test.checkedAt } : body)} />
      </div>
    </section>
  )
}

/** Accept, or send back with one fixed reason, shown in the language the worker will read it in. */
function Decision({ review, canAccept = true, yes, yesText, noText, reasons, texts, lang, busy, onDecide }) {
  const [mode, setMode] = useState('') // '' | 'again' | 'change'
  const [reason, setReason] = useState('')
  const formRef = useRef(null)
  useEffect(() => { if (mode === 'again') formRef.current?.scrollIntoView({ block: 'end' }) }, [mode])
  const send = async (body) => { if (await onDecide(body)) { setMode(''); setReason('') } }

  if (review && !mode) {
    const ok = review.decision === yes
    return (
      <div className={`as-decision ${ok ? 'approved' : 'rejected'}`}>
        <div className="as-decision-head">
          <Icon name={ok ? 'check' : 'retake'} size={16} />
          <b>{ok ? (yes === 'accepted' ? 'Accepted' : 'Approved') : 'Sent back to the worker'}</b>
          <span className="xsmall">{fmtDay(review.at)}</span>
          <button type="button" className="link xsmall" style={{ marginLeft: 'auto' }} disabled={busy} onClick={() => setMode('change')}>Change decision</button>
        </div>
        {!ok && <p className="of-reason">{texts[review.reason].en}</p>}
      </div>
    )
  }
  if (mode === 'again') {
    return (
      <div className="as-form" ref={formRef}>
        <fieldset className="of-reasons">
          <legend className="as-form-label">What should the worker know?</legend>
          {reasons.map((r) => (
            <label key={r}>
              <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
              <span>{texts[r].en}{lang !== 'en' && <span className="small muted" lang={lang}>{t(texts[r], lang)}</span>}</span>
            </label>
          ))}
        </fieldset>
        <div className="as-form-row">
          <button type="button" className="link small" onClick={() => setMode('')}>Cancel</button>
          <button type="button" className="btn danger sm" disabled={busy || !reason} onClick={() => send({ decision: 'again', reason })}>
            <Icon name="send" size={16} />{busy ? 'Sending…' : 'Send back'}
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="as-actions of-actions">
      {mode === 'change' && <button type="button" className="link small" onClick={() => setMode('')}>Cancel</button>}
      <button type="button" className="btn secondary sm" disabled={busy} onClick={() => setMode('again')}><Icon name="retake" size={16} />{noText}</button>
      <button type="button" className="btn success sm" disabled={busy || !canAccept} onClick={() => send({ decision: yes })}><Icon name="check" size={16} />{busy ? 'Saving…' : yesText}</button>
    </div>
  )
}
