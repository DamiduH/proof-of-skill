import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MAX_ANSWER_SECONDS, t, TEST_REASONS } from '@pos/shared'
import { apiEnabled } from '../lib/api'
import { cameraSupported, inAppBrowser } from '../lib/integrity'
import { AUDIO_CANDIDATES, openCamera, startRecording, stopStream } from '../lib/recorder'
import { latestResult, testClient } from '../lib/rpl'
import { errorText, rplText } from '../lib/rplText'
import Icon from '../components/Icon'

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
/** Low, so a whole test fits the 50 MB storage limit. */
const TEST_VIDEO_BPS = 200_000
const MAX_TEST_SECONDS = 25 * 60
const TIP_ICONS = ['mic', 'clock', 'video', 'check', 'shield']
/** The server already has a test from this worker, so there is a result to show instead of a new test. */
const HAS_RESULT = ['test_quit', 'already_sent', 'already_approved']

function TestResultView({ result, lang }) {
  const x = rplText(lang)
  return (
    <main className="wash" lang={lang}>
      <div className="page kt-page cascade">
        <div className="topnav">
          <span className={`pill ${result.review ? 'pill-approved' : 'pill-pending'}`}>{result.review ? x.test.approved : x.test.waiting}</span>
          <Link className="icon-btn" to="/" aria-label={x.close} style={{ marginLeft: 'auto' }}><Icon name="close" /></Link>
        </div>
        <header>
          <p className="progress-big"><b>{result.marks}</b><span>{x.test.ofMarks(result.outOf)}</span></p>
          <p className="page-lead">{result.review ? x.test.resultApproved : x.test.resultWaiting}</p>
        </header>
        <p className="kt-sim"><span className="pill pill-neutral no-dot">{x.simulation}</span>{x.test.notOfficial}</p>

        {result.flags.length > 0 && (
          <div className="banner warning">
            <Icon name="alert" size={20} />
            <div className="body">
              <strong>{result.review ? x.test.officerSaw : x.test.officerWillSee}</strong>
              <ul className="lines compact small">
                {result.flags.map((f, i) => <li key={i}>{x.test.flags[f.type](f.seconds)}</li>)}
              </ul>
            </div>
          </div>
        )}

        <section className="home-section">
          <h2 className="section-label">{x.test.yourAnswers}</h2>
          <ol className="kt-answers">
            {result.answers.map((a, i) => (
              <li key={i}>
                <div className="spread"><strong>{a.question}</strong><span className="num">{a.marks}/{a.outOf}</span></div>
                <p className="muted small">{a.transcript ? `“${a.transcript}”` : x.test.noAnswer}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="sticky-cta"><Link className="btn dark block cta" to="/">{x.backHome}</Link></div>
      </div>
    </main>
  )
}

// The spoken knowledge test. The server picks the questions, keeps the time and marks; this page plays
// the question, records the voice and films the worker. Camera video goes to private storage for the
// officer and never to AI.
// intro -> face -> code -> (question -> recording -> writing -> check -> marking -> marked) x5 -> finishing -> result
// `client`: the API calls; /preview/test passes sample answers.
export default function KnowledgeTest({ profile, client = testClient, preview = null }) {
  const lang = profile.language || 'en'
  const x = rplText(lang)
  const nav = useNavigate()
  const [phase, setPhase] = useState(preview?.result ? 'result' : 'intro')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [test, setTest] = useState(null) // { attemptId, spokenCode, questions }
  const [n, setN] = useState(0)
  const [question, setQuestion] = useState('')
  const [left, setLeft] = useState(0)
  const [secs, setSecs] = useState(0)
  const [heard, setHeard] = useState(null) // { transcript, canRetake }
  const [marked, setMarked] = useState(null)
  const [result, setResult] = useState(preview?.result || null)
  const [away, setAway] = useState(false) // show "you left the app"
  const [playing, setPlaying] = useState('idle') // idle | loading | playing | error
  const [faceOk, setFaceOk] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const [sentBack, setSentBack] = useState(preview?.sentBack || null) // the officer asked for a new test

  // A test already sent, or left halfway, shows its result. One the officer sent back shows why, above Start.
  useEffect(() => {
    if (preview || !apiEnabled) return
    let active = true
    latestResult().then((r) => {
      if (!active || !r) return
      if (r.review?.decision === 'again') return setSentBack(r.review)
      setPhase((p) => (p === 'intro' ? 'result' : p))
      setResult(r)
    }).catch(() => {}) // the server checks again when the test starts
    return () => { active = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const cameraRef = useRef(null) // the whole-test recording
  const answerRef = useRef(null)
  const retryRef = useRef(null) // what "Try again" does
  const audioRef = useRef(null)
  const playId = useRef(0) // a newer question or recording makes a slow audio reply stale
  const deadlineRef = useRef(0)

  const testing = !['intro', 'face', 'result'].includes(phase)

  useEffect(() => () => {
    playId.current++
    audioRef.current?.pause()
    cameraRef.current?.stop()
    stopStream(streamRef.current)
  }, [])

  // Leaving the app during the test is reported, timed and shown to the worker straight away.
  const attemptId = test?.attemptId
  useEffect(() => {
    if (!testing || phase === 'finishing' || !attemptId) return
    let hiddenAt = document.hidden ? Date.now() : 0
    const onChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
      } else if (hiddenAt) {
        const seconds = Math.max(1, Math.round((Date.now() - hiddenAt) / 1000))
        hiddenAt = 0
        setAway(true)
        client.flag(attemptId, 'left-app', seconds).catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [testing, phase === 'finishing', attemptId, client]) // eslint-disable-line react-hooks/exhaustive-deps

  // The question's clock. The server has the final say; this one shows it and closes the question.
  const clockOn = phase === 'question' || phase === 'recording'
  const timeUp = useRef(() => {})
  timeUp.current = () => {
    if (phase === 'recording') answerRef.current?.stop()
    else if (heard) setPhase('check') // was about to say it again: keep the first answer
    else confirm()
  }
  useEffect(() => {
    if (!clockOn) return
    const tick = () => {
      const s = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
      setLeft(s)
      if (s === 0) {
        clearInterval(timer)
        timeUp.current()
      }
    }
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [clockOn, n])

  function startClock(seconds) {
    deadlineRef.current = Date.now() + seconds * 1000
    setLeft(seconds)
  }

  /** Runs one server step. On failure the same step can be tried again. */
  async function run(step) {
    setBusy(true)
    setError('')
    retryRef.current = null
    try {
      await step()
    } catch (e) {
      setError(errorText(e, lang))
      retryRef.current = () => run(step)
    }
    setBusy(false)
  }

  async function openFace() {
    setError('')
    try {
      stopStream(streamRef.current)
      const stream = await openCamera('user')
      streamRef.current = stream
      videoRef.current.srcObject = stream
      videoRef.current.muted = true
      setPhase('face')
      await videoRef.current.play()
    } catch (e) {
      setError(errorText(e, lang))
    }
  }

  // Simulated: nothing compares the face. In a live version the government would run this check.
  function checkFace() {
    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      setFaceOk(true)
    }, 1400)
  }

  const begin = () => run(async () => {
    const started = await client.start().catch(async (e) => {
      const sent = HAS_RESULT.includes(e.code) && (await latestResult().catch(() => null))
      if (!sent) throw e
      stopStream(streamRef.current)
      setResult(sent)
      setPhase('result')
    })
    if (!started) return
    setTest(started)
    cameraRef.current = startRecording(streamRef.current, { maxSeconds: MAX_TEST_SECONDS, videoBps: TEST_VIDEO_BPS })
    cameraRef.current.done.catch(() => {})
    streamRef.current.getVideoTracks()[0]?.addEventListener('ended', () => {
      client.flag(started.attemptId, 'camera-stopped').catch(() => {})
    })
    setPhase('code')
  })

  const openQuestion = (index) => run(async () => {
    const q = await client.open(test.attemptId, index)
    setN(index)
    setQuestion(q.question)
    setHeard(null)
    setMarked(null)
    setAway(false)
    startClock(q.secondsLeft)
    setPhase('question')
    play(index)
  })

  async function play(index = n) {
    const id = ++playId.current
    audioRef.current?.pause()
    setPlaying('loading')
    try {
      const url = await client.audio(test.attemptId, index)
      if (id !== playId.current) return
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => { if (id === playId.current) setPlaying('idle') }
      await audio.play()
      if (id === playId.current) setPlaying('playing')
    } catch {
      if (id === playId.current) setPlaying('error')
    }
  }
  function stopAudio() {
    playId.current++
    audioRef.current?.pause()
    setPlaying('idle')
  }

  function record() {
    stopAudio()
    setError('')
    setSecs(0)
    const voice = new MediaStream(streamRef.current.getAudioTracks())
    try {
      answerRef.current = startRecording(voice, { onTick: setSecs, maxSeconds: MAX_ANSWER_SECONDS, candidates: AUDIO_CANDIDATES })
    } catch {
      return setError(x.test.micStopped)
    }
    setPhase('recording')
    answerRef.current.done.then(({ blob, mimeType }) => {
      setPhase('writing')
      let sent = false
      run(async () => {
        // After "we could not write it down", ask again without sending the audio twice.
        const reply = sent
          ? await client.transcribe(test.attemptId, n)
          : await client.answer(test.attemptId, n, new Blob([blob], { type: mimeType })).catch((e) => {
              sent = e.code === 'transcribe_failed'
              if (e.code === 'time_up') return null
              throw e
            })
        if (!reply) return confirm() // too late: move on instead of offering "Try again"
        startClock(reply.secondsLeft)
        setHeard(reply)
        setPhase('check')
      })
    }).catch(() => {
      setPhase('question')
      setError(x.test.recordFailed)
    })
  }

  function confirm() {
    stopAudio()
    setAway(false)
    setPhase('marking')
    run(async () => {
      setMarked(await client.confirm(test.attemptId, n))
      setPhase('marked')
    })
  }

  function finish() {
    setPhase('finishing')
    let saved = false
    run(async () => {
      if (!saved) {
        cameraRef.current.stop()
        const { blob } = await cameraRef.current.done
        stopStream(streamRef.current)
        // One retry, then finish anyway: the server flags the missing recording for the officer.
        await client.saveRecording(test.attemptId, blob).catch(() => client.saveRecording(test.attemptId, blob)).catch(() => {})
        saved = true
      }
      setResult(await client.finish(test.attemptId))
      setPhase('result')
    })
  }

  // Once a question was shown the test counts, so leaving sends it to the officer as it is. If this call
  // is lost, the server closes the test itself, on the next start or after a while.
  async function leave() {
    setBusy(true)
    await client.leave(test.attemptId).catch(() => {})
    nav('/')
  }

  if (phase === 'result') return <TestResultView result={result} lang={lang} />

  const blocked = !preview && (!apiEnabled || inAppBrowser() || !cameraSupported())
  const last = test && n === test.questions - 1
  const camClass = phase === 'intro' || phase === 'finishing' ? 'sr-only' : phase === 'face' || phase === 'code' ? 'kt-cam large' : 'kt-cam'

  return (
    <main className="wash" lang={lang}>
      <div className="page kt-page">
        <div className="topnav">
          {testing ? (
            <button type="button" className="icon-btn" onClick={() => setLeaving(true)} aria-label={x.test.leaveLabel}><Icon name="close" /></button>
          ) : (
            <Link className="icon-btn back" to="/" aria-label={x.backHome}><Icon name="chevron-left" /></Link>
          )}
          {testing && question && phase !== 'finishing' && <span className="kt-count">{x.test.count(n + 1, test.questions)}</span>}
          {clockOn && <span className={`kt-clock num ${left <= 15 ? 'is-low' : ''}`} role="timer"><Icon name="clock" size={18} />{fmt(left)}</span>}
        </div>

        {leaving && (
          <div className="banner warning" role="alert">
            <Icon name="alert" size={20} />
            <div className="body">
              <strong>{x.test.leaveTitle}</strong>
              <span className="small">{question ? x.test.leaveCounts : x.test.leaveFree}</span>
              <span className="cluster">
                <button type="button" className="btn dark sm" onClick={() => setLeaving(false)}>{x.test.keepGoing}</button>
                <button type="button" className="btn ghost sm" disabled={busy} onClick={leave}>{x.test.leave}</button>
              </span>
            </div>
          </div>
        )}
        {away && (
          <div className="banner warning" role="alert">
            <Icon name="alert" size={20} />
            <div className="body">
              <strong>{x.test.leftTitle}</strong>
              <span className="small">{x.test.leftText}</span>
            </div>
          </div>
        )}

        {/* One video node for the whole test, so the camera keeps its stream between screens. */}
        <div className={camClass}>
          <video ref={videoRef} playsInline autoPlay muted />
          {testing && <span className="rec-badge">{x.test.recording}</span>}
          {phase === 'face' && <span className={`kt-oval ${faceOk ? 'is-ok' : ''}`} aria-hidden="true" />}
        </div>

        {phase === 'intro' && (
          <div className="cascade">
            {sentBack && (
              <div className="banner warning">
                <Icon name="retake" size={20} />
                <div className="body">
                  <strong>{x.test.newTestAsked}</strong>
                  <span className="small">{t(TEST_REASONS[sentBack.reason], lang)}</span>
                </div>
              </div>
            )}
            <header>
              <h1 className="rec-title">{x.test.title}</h1>
              <p className="page-lead">{x.test.lead}</p>
            </header>
            <ul className="rec-steps">
              {x.test.tips.map(([label, text], i) => (
                <li key={label}><span className="ic"><Icon name={TIP_ICONS[i]} size={20} /></span><span className="body"><span className="label">{label}</span><span className="text">{text}</span></span></li>
              ))}
            </ul>
            <p className="kt-sim"><span className="pill pill-neutral no-dot">{x.simulation}</span>{x.test.notOfficial}</p>
          </div>
        )}

        {phase === 'face' && (
          <header className="kt-center">
            <h1 className="rec-title">{faceOk ? x.test.faceDone : x.lookAtCamera}</h1>
            <p className="page-lead">{x.faceLive}</p>
            <p className="kt-sim"><span className="pill pill-neutral no-dot">{x.simulation}</span>{x.noFaceMatch}</p>
          </header>
        )}

        {phase === 'code' && (
          <header className="kt-center">
            <h1 className="rec-title">{x.test.readNumber}</h1>
            <strong className="kt-code num">{test.spokenCode}</strong>
            <p className="page-lead">{x.test.readWhy}</p>
          </header>
        )}

        {['question', 'recording', 'writing', 'check', 'marking', 'marked'].includes(phase) && (
          <h1 className={`rec-title kt-question ${phase === 'question' || phase === 'recording' ? '' : 'small'}`}>{question}</h1>
        )}

        {phase === 'question' && (
          <button type="button" className="btn secondary sm listen-btn" onClick={() => (playing === 'playing' ? stopAudio() : play())} disabled={playing === 'loading'}>
            {playing === 'loading' ? <span className="spinner" aria-hidden="true" /> : <Icon name={playing === 'playing' ? 'close' : 'volume'} size={18} />}
            {playing === 'loading' ? x.test.audioLoading : playing === 'playing' ? x.test.stop : playing === 'error' ? x.test.audioAgain : x.test.listenAgain}
          </button>
        )}

        {phase === 'recording' && (
          <p className="kt-status" aria-live="polite"><span className="kt-wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>{x.test.listening} {fmt(secs)}</p>
        )}
        {(phase === 'writing' || phase === 'marking' || phase === 'finishing') && !error && (
          <p className="kt-status" role="status">
            <span className="spinner" aria-hidden="true" />
            {phase === 'writing' ? x.test.writing : phase === 'marking' ? x.test.marking : x.test.saving}
          </p>
        )}

        {phase === 'marked' && marked && (
          <section className="kt-marked" aria-live="polite">
            <p className="progress-big"><b>{marked.marks}</b><span>{x.test.ofMarks(marked.outOf)}</span></p>
            {/* The marking points are in English only, so other languages see their own words that earned the marks. */}
            {marked.covered.length > 0 && (
              <ul>
                {[...new Set(marked.covered.map((c) => (lang === 'en' ? c.point : `“${c.quote}”`)))].map((text) => (
                  <li key={text}><Icon name="check" size={18} /><span>{text}</span></li>
                ))}
              </ul>
            )}
            {!marked.transcript && <p className="muted small">{x.test.noAnswerRecorded}</p>}
          </section>
        )}

        {(phase === 'check' || phase === 'marking' || phase === 'marked') && heard && (
          <section className="kt-said">
            <span className="section-label">{phase === 'check' ? x.test.isThisIt : x.test.yourAnswer}</span>
            <p>{heard.transcript ? `“${heard.transcript}”` : x.test.notHeard}</p>
          </section>
        )}

        {(error || blocked) && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body small">
              {error || (!apiEnabled ? x.test.noServer : x.useChrome)}
            </div>
          </div>
        )}

        <div className="sticky-cta kt-actions">
          {error && retryRef.current ? (
            <button type="button" className="btn dark block cta" disabled={busy} onClick={() => retryRef.current()}>{x.tryAgain}</button>
          ) : phase === 'intro' ? (
            <button type="button" className="btn dark block cta" disabled={blocked} onClick={openFace}><Icon name="video" size={22} />{x.openCamera}</button>
          ) : phase === 'face' ? (
            <button type="button" className="btn dark block cta" disabled={busy} onClick={faceOk ? begin : checkFace}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {faceOk ? x.test.start : busy ? x.checking : x.checkFace}
            </button>
          ) : phase === 'code' ? (
            <button type="button" className="btn dark block cta" disabled={busy} onClick={() => openQuestion(0)}>{x.test.firstQuestion}<Icon name="chevron-right" size={22} /></button>
          ) : phase === 'question' ? (
            <>
              <button type="button" className="btn dark block cta" onClick={record}><Icon name="mic" size={22} />{heard ? x.test.sayAgain : x.test.answer}</button>
              {!heard && <button type="button" className="btn ghost block" onClick={confirm}>{x.test.dontKnow}</button>}
            </>
          ) : phase === 'recording' ? (
            <button type="button" className="btn dark block cta" onClick={() => answerRef.current.stop()}><Icon name="check" size={22} />{x.test.done}</button>
          ) : phase === 'check' ? (
            <>
              <button type="button" className="btn dark block cta" onClick={confirm}><Icon name="check" size={22} />{heard.transcript ? x.test.yes : x.test.goOn}</button>
              {heard.canRetake && Date.now() < deadlineRef.current && (
                <button type="button" className="btn ghost block" onClick={() => setPhase('question')}>{x.test.no}</button>
              )}
            </>
          ) : phase === 'marked' ? (
            <button type="button" className="btn dark block cta" disabled={busy} onClick={() => (last ? finish() : openQuestion(n + 1))}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {last ? x.test.finish : x.test.next}{!busy && <Icon name="chevron-right" size={22} />}
            </button>
          ) : null}
        </div>
      </div>
    </main>
  )
}
