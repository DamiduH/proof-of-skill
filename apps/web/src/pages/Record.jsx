import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { findCriterion, instructionFor } from '../lib/checklist'
import { checkAndSave, startTake, takeUsable } from '../lib/evidence'
import { MAX_INLINE_BYTES, MAX_SECONDS, openCamera, startRecording, stopStream } from '../lib/recorder'
import { cameraSupported, devUploadEnabled, getCoarseLocation, inAppBrowser } from '../lib/integrity'
import AnalysisView from '../components/AnalysisView'
import Icon from '../components/Icon'

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function Record({ profile }) {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const criterion = findCriterion(params.get('c'))
  const lang = profile.language || 'en'

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const recRef = useRef(null)
  const gpsRef = useRef(null)
  const takeRef = useRef(null) // { takeId, spokenCode, expiresAt, source } from src/lib/evidence.js

  // idle -> preview -> recording -> checking -> result | error
  const [phase, setPhase] = useState('idle')
  const [code, setCode] = useState('')
  const [secs, setSecs] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [facing, setFacing] = useState('environment')
  const [takeReady, setTakeReady] = useState(false)
  const [copied, setCopied] = useState(false)
  const devUpload = devUploadEnabled()

  useEffect(() => () => stopStream(streamRef.current), [])

  if (!criterion) {
    return (
      <main className="page stack">
        <div className="topbar">
          <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
        </div>
        <div className="banner warning">
          <Icon name="alert" size={20} />
          <div className="body"><strong>Criterion not found</strong><span className="small">Pick a task from your checklist to film.</span></div>
        </div>
        <Link className="btn lg block" to="/">Back to home</Link>
      </main>
    )
  }

  const instr = instructionFor(criterion, lang)

  if (inAppBrowser() || !cameraSupported()) {
    function copyLink() {
      navigator.clipboard?.writeText(location.href).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }).catch(() => {})
    }
    return (
      <main className="screen">
        <div className="topbar">
          <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
          <span className="pill pill-neutral no-dot">{criterion.id}</span>
        </div>
        <div className="banner warning">
          <Icon name="alert" size={22} />
          <div className="body">
            <strong>Open in Chrome to film</strong>
            <p className="small">WhatsApp and Facebook block the camera. Tap the menu and choose “Open in Chrome” (or Safari on iPhone).</p>
            <p className="small" lang="si">WhatsApp/Facebook තුළ කැමරාව වැඩ නොකරයි. Chrome තුළ විවෘත කරන්න.</p>
            <p className="small" lang="ta">WhatsApp/Facebook-இல் கேமரா வேலை செய்யாது. Chrome-இல் திறக்கவும்.</p>
          </div>
        </div>
        <div className="bottom">
          <button type="button" className="btn lg block" onClick={copyLink}>
            <Icon name={copied ? 'check' : 'doc'} size={20} />
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      </main>
    )
  }

  async function openPreview(mode = facing) {
    setError('')
    try {
      stopStream(streamRef.current)
      const stream = await openCamera(mode)
      streamRef.current = stream
      videoRef.current.srcObject = stream
      videoRef.current.muted = true
      await videoRef.current.play()
      setPhase('preview')
      gpsRef.current = getCoarseLocation() // ask early; resolves in background
      await prepareTake()
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Camera and microphone access is needed to record. Allow access in your browser settings and try again.' : e.message)
      setPhase('error')
    }
  }

  // Get the spoken code while the preview is open (from the server when the API is on).
  // Flipping the camera keeps the same take; a used or nearly expired one is replaced.
  async function prepareTake() {
    if (takeUsable(takeRef.current)) return setTakeReady(true)
    setTakeReady(false)
    takeRef.current = await startTake(criterion, 'in-app')
    setTakeReady(true)
  }

  async function begin() {
    if (!takeUsable(takeRef.current)) {
      try {
        await prepareTake()
      } catch (e) {
        return fail(e)
      }
    }
    const take = takeRef.current
    setCode(take.spokenCode)
    setSecs(0)
    recRef.current = startRecording(streamRef.current, { onTick: setSecs })
    setPhase('recording')
    recRef.current.done.then((out) => finish(out, take)).catch((e) => fail(e))
  }

  async function finish({ blob, mimeType, durationSec }, take) {
    stopStream(streamRef.current)
    setPhase('checking')
    try {
      if (blob.size > MAX_INLINE_BYTES) throw new Error('This take is too large. Please record a shorter clip.')
      const gpsArea = take.source === 'in-app' ? await gpsRef.current : null
      const { analysis, sha256, serverChecks } = await checkAndSave({
        take, blob, mimeType, durationSec, gpsArea, criterion, profile, uid: user.uid,
      })
      setResult({ analysis, sha256, source: take.source, serverChecks })
      setPhase('result')
    } catch (e) {
      fail(e)
    }
  }

  function fail(e) {
    stopStream(streamRef.current)
    setError(e.message || String(e))
    setPhase('error')
  }

  function flipCamera() {
    const m = facing === 'environment' ? 'user' : 'environment'
    setFacing(m)
    openPreview(m)
  }

  // Hidden developer switch (?dev=1): upload a test clip. Always marked "Uploaded: not verified".
  async function onUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.src = URL.createObjectURL(file)
    const durationSec = await new Promise((r) => { v.onloadedmetadata = () => r(Math.round(v.duration || 0)); v.onerror = () => r(0) })
    URL.revokeObjectURL(v.src)
    setCode('UPLOAD')
    try {
      const take = await startTake(criterion, 'upload')
      finish({ blob: file, mimeType: file.type || 'video/mp4', durationSec }, take)
    } catch (err) {
      fail(err)
    }
  }

  const inCamera = phase === 'preview' || phase === 'recording'

  return (
    <>
      {/* Keep the video node mounted in one stable slot so srcObject survives the idle -> preview transition. */}
      <div className={inCamera ? 'cam-stage' : 'sr-only'} aria-hidden={!inCamera}>
        <video ref={videoRef} className="cam-video" playsInline autoPlay muted />
        {inCamera && (
          <>
            <div className="cam-top">
              <Link className="icon-btn glass" to="/" aria-label="Close camera">
                <Icon name="close" />
              </Link>
              {phase === 'recording' ? (
                <span className="rec-badge num" aria-live="off">{fmt(secs)} / {fmt(MAX_SECONDS)}</span>
              ) : (
                <span className="cam-pill num">{takeReady ? `Max ${fmt(MAX_SECONDS)}` : 'Getting code…'}</span>
              )}
              <button
                type="button"
                className="icon-btn glass"
                onClick={flipCamera}
                disabled={phase === 'recording'}
                aria-label="Flip camera"
              >
                <Icon name="flip" />
              </button>
            </div>

            <div className="cam-center">
              {phase === 'recording' && (
                <div className="spoken-code">
                  <small>Say this code</small>
                  <strong>{code}</strong>
                </div>
              )}
            </div>

            <div className="cam-bottom">
              <p className="cam-prompt" lang={lang}>{instr.show}</p>
              <button
                type="button"
                className={phase === 'recording' ? 'shutter recording' : 'shutter'}
                onClick={phase === 'recording' ? () => recRef.current.stop() : begin}
                disabled={phase === 'preview' && !takeReady}
                aria-label={phase === 'recording' ? 'Stop recording' : 'Start recording'}
              />
            </div>
          </>
        )}
      </div>

      {(phase === 'idle' || phase === 'error') && (
        <main className="screen">
          <div className="topbar">
            <Link className="icon-btn back" to="/" aria-label="Back to home">
              <Icon name="chevron-left" />
            </Link>
            <span className="pill pill-info no-dot">{criterion.id}</span>
          </div>

          <div className="stack">
            <h1 lang={lang}>{instr.show}</h1>
            {instr.why && (
              <div className="tile">
                <div className="cluster" style={{ alignItems: 'flex-start', gap: 'var(--space-3)' }}>
                  <Icon name="mic" size={22} style={{ flex: 'none', marginTop: 2, color: 'var(--brand-strong)' }} />
                  <p className="grow" lang={lang}>{instr.why}</p>
                </div>
              </div>
            )}
            <div className="banner">
              <Icon name="info" size={20} />
              <div className="body small">
                <strong>Say the code out loud</strong>
                <span>A 4-digit number appears when recording starts. Say it clearly so your clip can be verified.</span>
              </div>
            </div>
            {phase === 'error' && (
              <div className="banner danger" role="alert">
                <Icon name="alert" size={20} />
                <div className="body small">{error}</div>
              </div>
            )}
            {devUpload && (
              <label className="dev-upload">
                <span>DEV: upload test clip (not verified)</span>
                <input type="file" accept="video/*" onChange={onUpload} />
              </label>
            )}
          </div>

          <div className="bottom">
            <button type="button" className="btn lg block" onClick={() => openPreview()}>
              <Icon name="video" size={22} />
              {phase === 'error' ? 'Try again' : 'Open camera'}
            </button>
          </div>
        </main>
      )}

      {phase === 'checking' && (
        <main className="screen" aria-busy="true">
          <div className="stack" style={{ margin: 'auto 0', alignItems: 'center', textAlign: 'center' }}>
            <span className="spinner" style={{ width: 36, height: 36, color: 'var(--brand)' }} aria-hidden="true" />
            <h2>Checking your clip…</h2>
            <div className="steps" style={{ width: 160 }} aria-hidden="true">
              <i className="done" />
              <i className="now" />
              <i />
            </div>
            <p className="muted small" style={{ maxWidth: '34ch' }}>
              Uploading securely, verifying the file hash, and checking your skill with Gemini. Keep this screen open.
            </p>
          </div>
        </main>
      )}

      {phase === 'result' && result && (
        <main className="page stack">
          <div className="topbar">
            <h1>Clip checked</h1>
            <Link className="icon-btn" to="/" aria-label="Close"><Icon name="close" /></Link>
          </div>

          {result.source === 'upload' && (
            <div className="banner danger">
              <Icon name="alert" size={20} />
              <div className="body"><strong>Uploaded: not verified</strong></div>
            </div>
          )}

          {result.serverChecks?.hashMatches && result.source === 'in-app' && (
            <div className="banner success">
              <Icon name="shield" size={20} />
              <div className="body">
                <strong>Recorded in the app</strong>
                <span className="small">The server received the same file this phone recorded.</span>
              </div>
            </div>
          )}

          <div className="card">
            <AnalysisView analysis={result.analysis} />
          </div>

          <div className="cluster" style={{ gap: 'var(--space-3)' }}>
            <button type="button" className="btn secondary lg grow" onClick={() => { setResult(null); openPreview() }}>
              <Icon name="retake" size={20} />
              Re-take
            </button>
            <button type="button" className="btn lg grow" onClick={() => nav('/')}>
              <Icon name="check" size={20} />
              Done
            </button>
          </div>
        </main>
      )}
    </>
  )
}
