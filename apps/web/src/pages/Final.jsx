import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FINAL_MATERIALS, t } from '@pos/shared'
import { checklistFor, unitCriteria } from '../lib/checklist'
import { cameraSupported, inAppBrowser } from '../lib/integrity'
import { openCamera, stopStream } from '../lib/recorder'
import { finalClient, slotDay, slotTime } from '../lib/rpl'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'

const MISSING = {
  route: { title: 'Your NVQ Level 4 route', to: '/route' },
  documents: { title: 'Documents accepted by a TVEC officer', to: '/route' },
  test: { title: 'Knowledge test approved by a TVEC officer', to: '/test' },
  portfolio: { title: 'Filmed tasks approved by your assessor', to: '/' },
}

// Step 4. Locked until officials approve the earlier steps, then: pick a time, see what to have ready,
// join the call, and read the result. The call is a simulation: it opens the worker's own camera and
// sends nothing. `preview` (dev-only /preview/final*) comes with a sample `client`.
export default function Final({ profile, client = finalClient, preview = null }) {
  const lang = profile.language || 'en'
  const trade = profile.trade
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [slot, setSlot] = useState('')
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [calling, setCalling] = useState(false)

  const load = () => client.get().then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data && !error) return <LoadingScreen />
  if (calling) return <Call trade={trade} lang={lang} onLeave={() => { setCalling(false); load() }} />

  const final = data?.final
  const again = final?.result?.outcome === 'not-yet'
  const booked = final && !final.result
  const choosing = data && !data.missing.length && (picking || (!booked && !final?.result))

  async function book() {
    setBusy(true)
    setError('')
    try {
      setData(await client.book(slot))
      setPicking(false)
      setSlot('')
    } catch (e) {
      setError(e.message || String(e))
    }
    setBusy(false)
  }

  return (
    <main className="wash">
      <div className="page cascade route-page fa-page">
        <div className="topnav">
          <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
          <span className="pill pill-neutral no-dot" style={{ marginLeft: 'auto' }}>Simulation</span>
        </div>

        {!data ? null : choosing ? (
          <>
            <header>
              <h1 className="rec-title">{booked ? 'Change your time' : 'Book your final assessment'}</h1>
              <p className="page-lead">Two assessors watch you work on a video call. Pick a time when you can be at your workplace.</p>
            </header>
            <Slots slots={data.slots} value={slot} onPick={setSlot} />
          </>
        ) : final?.result ? (
          <Result final={final} trade={trade} lang={lang} />
        ) : booked ? (
          <>
            <header className="route-card">
              <p className="route-kicker">Your final assessment</p>
              <h1>{slotTime(final.slot)}</h1>
              <p>{slotDay(final.slot)}, on a video call with two assessors.</p>
            </header>
            <section className="home-section">
              <h2 className="section-label">Have these ready</h2>
              <ul className="group-list">
                {(FINAL_MATERIALS[trade] || []).map((m) => (
                  <li key={m.en} className="group-row"><Icon name="tool" size={20} /><span className="body"><span className="title" lang={lang}>{t(m, lang)}</span></span></li>
                ))}
              </ul>
            </section>
            {!final.canChange && <p className="form-hint">Your assessors have started. Your result will show here.</p>}
          </>
        ) : (
          <>
            <header>
              <h1 className="rec-title">Final assessment</h1>
              <p className="page-lead">Two assessors watch you work on a video call. You can book it when these are done.</p>
            </header>
            <ul className="group-list" style={{ marginTop: 'var(--space-6)' }}>
              {Object.entries(MISSING).filter(([k]) => k !== 'route' || data.missing.includes('route')).map(([k, m]) => {
                const done = !data.missing.includes(k) && !data.missing.includes('route')
                return (
                  <li key={k}>
                    <Link className="group-row" to={preview ? '#' : m.to}>
                      <span className={`icon-tile sm ${done ? 'success' : 'soft'}`}><Icon name={done ? 'check' : 'clock'} size={18} /></span>
                      <span className="body"><span className="title">{m.title}</span><span className="meta">{done ? 'Done' : 'Not yet'}</span></span>
                      <Icon name="chevron-right" size={18} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        {error && (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-4)' }}>
            <Icon name="alert" size={20} /><div className="body small">{error}</div>
          </div>
        )}

        <div className="sticky-cta">
          {!data ? (
            <button type="button" className="btn dark block cta" onClick={() => { setError(''); load() }}>Try again</button>
          ) : choosing ? (
            <>
              {slot && <button type="button" className="btn dark block cta" disabled={busy} onClick={book}>{busy && <span className="spinner" aria-hidden="true" />}Book {slotDay(slot)}, {slotTime(slot)}</button>}
              {picking && <button type="button" className="btn ghost block" onClick={() => setPicking(false)}>Go back</button>}
            </>
          ) : again ? (
            data.missing.length
              ? <Link className="btn dark block cta" to={MISSING[data.missing[0]].to}>See what is missing</Link>
              : <button type="button" className="btn dark block cta" onClick={() => setPicking(true)}>Book another final assessment</button>
          ) : final?.certificateCode ? (
            <Link className="btn dark block cta" to={preview ? '/preview/certificate' : `/check/${final.certificateCode}`}>Open your certificate<Icon name="chevron-right" size={22} /></Link>
          ) : booked ? (
            <>
              <button type="button" className="btn dark block cta" onClick={() => setCalling(true)}><Icon name="video" size={22} />Join the call</button>
              {final.canChange && <button type="button" className="btn ghost block" onClick={() => setPicking(true)}>Change the time</button>}
            </>
          ) : (
            <Link className="btn dark block cta" to="/">Back to home</Link>
          )}
        </div>
      </div>
    </main>
  )
}

function Slots({ slots, value, onPick }) {
  const days = [...new Set(slots.map(slotDay))]
  return days.map((day) => (
    <section key={day} className="home-section">
      <h2 className="section-label">{day}</h2>
      <div className="choices">
        {slots.filter((s) => slotDay(s) === day).map((s) => (
          <button key={s} type="button" className="choice" aria-pressed={value === s} onClick={() => onPick(s)}><span className="native">{slotTime(s)}</span></button>
        ))}
      </div>
    </section>
  ))
}

function Result({ final, trade, lang }) {
  const units = checklistFor(trade).units
  const { outcome, units: marks } = final.result
  const passed = units.filter((u) => marks[u.id] === 'competent')
  const rest = units.filter((u) => marks[u.id] === 'not-yet')
  const row = (u, icon, tone) => (
    <li key={u.id} className="group-row">
      <span className={`icon-tile sm ${tone}`}><Icon name={icon} size={18} /></span>
      <span className="body"><span className="title" lang={lang}>{t(u.title, lang)}</span></span>
    </li>
  )
  return (
    <>
      <header>
        <h1 className="rec-title">{outcome === 'competent' ? 'Competent' : 'Not yet competent'}</h1>
        <p className="page-lead">
          {outcome === 'competent'
            ? `Both assessors marked you competent in all ${units.length} units.`
            : `Both assessors marked you competent in ${passed.length} of ${units.length} units. Practise the rest and book again.`}
        </p>
      </header>
      {rest.length > 0 && (
        <section className="home-section">
          <h2 className="section-label">What to practise</h2>
          <ul className="rows">
            {rest.map((u) => (
              <li key={u.id} className="row-item fa-practise">
                <span className="icon-tile warning"><Icon name="retake" /></span>
                <span className="body">
                  <span className="title" lang={lang}>{t(u.title, lang)}</span>
                  <ul className="lines compact small">
                    {unitCriteria(u.id).map((c) => <li key={c.id} lang={lang}>{t(c.label, lang) || c.text}</li>)}
                  </ul>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {passed.length > 0 && (
        <section className="home-section">
          <h2 className="section-label">Units you passed</h2>
          <ul className="group-list">{passed.map((u) => row(u, 'check', 'success'))}</ul>
        </section>
      )}
    </>
  )
}

/** The worker's side of the call. Simulated: their own camera, a pretend face check, and no one on the line. */
function Call({ trade, lang, onLeave }) {
  const [phase, setPhase] = useState('intro') // intro -> face -> checking -> call
  const [error, setError] = useState('')
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(0)
  useEffect(() => () => { clearTimeout(timerRef.current); stopStream(streamRef.current) }, [])

  async function open() {
    setError('')
    if (inAppBrowser() || !cameraSupported()) return setError('Open this page in Chrome (or Safari on iPhone) to use your camera.')
    try {
      const stream = await openCamera('user')
      if (!videoRef.current) return stopStream(stream) // left while the browser was asking
      streamRef.current = stream
      videoRef.current.srcObject = stream
      setPhase('face')
      await videoRef.current.play()
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'The call needs your camera and microphone. Allow access in your browser settings and try again.' : e.message)
    }
  }
  const check = () => {
    setPhase('checking')
    timerRef.current = setTimeout(() => setPhase('call'), 1400)
  }

  return (
    <main className="wash">
      <div className="page kt-page">
        <div className="topnav">
          <button type="button" className="icon-btn" onClick={onLeave} aria-label="Leave the call"><Icon name="close" /></button>
        </div>
        <div className={phase === 'intro' ? 'sr-only' : phase === 'call' ? 'kt-cam fa-self' : 'kt-cam large'}>
          <video ref={videoRef} playsInline autoPlay muted />
          {['face', 'checking'].includes(phase) && <span className="kt-oval" aria-hidden="true" />}
        </div>
        <header className="kt-center">
          <h1 className="rec-title">{phase === 'intro' ? 'Join the call' : phase === 'call' ? 'You are on the call' : 'Look at the camera'}</h1>
          <p className="page-lead">
            {phase === 'intro' ? 'We check your face first. Then you show your work, one unit at a time.'
              : phase === 'call' ? 'In a live version, both assessors see and hear you here and ask you to show each unit.'
                : 'In a live version, this compares your face with your NIC photo.'}
          </p>
          <p className="kt-sim"><span className="pill pill-neutral no-dot">Simulation</span>{phase === 'intro' || phase === 'call' ? 'No one is on the line, and nothing is recorded or sent.' : 'No face matching happens here.'}</p>
        </header>
        {phase === 'call' && (
          <section className="home-section">
            <h2 className="section-label">What you will show</h2>
            <ul className="group-list">
              {checklistFor(trade).units.map((u) => <li key={u.id} className="group-row"><span className="body"><span className="title" lang={lang}>{t(u.title, lang)}</span></span></li>)}
            </ul>
          </section>
        )}
        {error && <div className="banner danger" role="alert"><Icon name="alert" size={20} /><div className="body small">{error}</div></div>}
        <div className="sticky-cta kt-actions">
          {phase === 'intro' && <button type="button" className="btn dark block cta" onClick={open}><Icon name="video" size={22} />Open camera</button>}
          {['face', 'checking'].includes(phase) && (
            <button type="button" className="btn dark block cta" disabled={phase === 'checking'} onClick={check}>
              {phase === 'checking' && <span className="spinner" aria-hidden="true" />}{phase === 'checking' ? 'Checking…' : 'Check my face'}
            </button>
          )}
          {phase === 'call' && <button type="button" className="btn dark block cta" onClick={onLeave}>Leave the call</button>}
        </div>
      </div>
    </main>
  )
}
