import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { findCriterion, instructionFor } from '../lib/checklist'
import { analyzeClip } from '../lib/gemini'
import { saveClip } from '../lib/clips'
import { MAX_INLINE_BYTES, MAX_SECONDS, openCamera, startRecording, stopStream } from '../lib/recorder'
import { cameraSupported, devUploadEnabled, getCoarseLocation, inAppBrowser, makeSpokenCode, sha256Hex } from '../lib/integrity'
import AnalysisView from '../components/AnalysisView'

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

  // idle -> preview -> recording -> checking -> result | error
  const [phase, setPhase] = useState('idle')
  const [code, setCode] = useState('')
  const [secs, setSecs] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [facing, setFacing] = useState('environment')
  const devUpload = devUploadEnabled()

  useEffect(() => () => stopStream(streamRef.current), [])

  if (!criterion) return <main className="page"><p>Unknown criterion.</p><Link to="/">Back</Link></main>
  const instr = instructionFor(criterion, lang)

  if (inAppBrowser() || !cameraSupported()) {
    return (
      <main className="page">
        <section className="card warn-card">
          <h2>Open in Chrome to film</h2>
          <p>WhatsApp and Facebook block the camera. Tap ⋮ and choose “Open in Chrome” (or Safari on iPhone).</p>
          <p>WhatsApp/Facebook තුළ කැමරාව වැඩ නොකරයි. Chrome තුළ විවෘත කරන්න.</p>
          <p>WhatsApp/Facebook-இல் கேமரா வேலை செய்யாது. Chrome-இல் திறக்கவும்.</p>
          <button className="btn" onClick={() => navigator.clipboard?.writeText(location.href)}>Copy link</button>
        </section>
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
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Please allow camera and microphone.' : e.message)
      setPhase('error')
    }
  }

  function begin() {
    const spokenCode = makeSpokenCode()
    setCode(spokenCode)
    setSecs(0)
    recRef.current = startRecording(streamRef.current, { onTick: setSecs })
    setPhase('recording')
    recRef.current.done.then((out) => finish(out, 'in-app', spokenCode)).catch((e) => fail(e))
  }

  async function finish({ blob, mimeType, durationSec }, source, spokenCode) {
    stopStream(streamRef.current)
    setPhase('checking')
    try {
      if (blob.size > MAX_INLINE_BYTES) throw new Error('This take is too large. Please record a shorter one.')
      const [sha256, gpsArea] = await Promise.all([sha256Hex(blob), source === 'in-app' ? gpsRef.current : null])
      const analysis = await analyzeClip({ blob, mimeType, spokenCode, criterion, profile, durationSec })
      await saveClip({
        uid: user.uid, blob, mimeType, durationSec, sha256, spokenCode, gpsArea,
        criterionId: criterion.id, unitId: criterion.unitId, source, analysis,
      })
      setResult({ analysis, sha256, source })
      setPhase('result')
    } catch (e) {
      fail(e)
    }
  }

  function fail(e) {
    setError(e.message || String(e))
    setPhase('error')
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
    finish({ blob: file, mimeType: file.type || 'video/mp4', durationSec }, 'upload', 'n/a')
  }

  return (
    <main className="page record">
      <Link to="/" className="muted">← Back</Link>
      <section className="card">
        <p className="muted small">{criterion.id}</p>
        <h2>{instr.show}</h2>
        <p>🗣 {instr.why}</p>
      </section>

      <div className={`viewfinder ${phase === 'preview' || phase === 'recording' ? '' : 'hidden'}`}>
        <video ref={videoRef} playsInline autoPlay muted />
        {phase === 'recording' && (
          <>
            <div className="code-overlay">
              <small>Say this code</small>
              <strong>{code}</strong>
            </div>
            <div className="rec-timer">● {fmt(secs)} / {fmt(MAX_SECONDS)}</div>
          </>
        )}
      </div>

      {phase === 'idle' && <button className="btn big" onClick={() => openPreview()}>Open camera</button>}
      {phase === 'preview' && (
        <div className="row gap">
          <button className="btn big rec" onClick={begin}>● Start</button>
          <button
            className="btn secondary"
            onClick={() => { const m = facing === 'environment' ? 'user' : 'environment'; setFacing(m); openPreview(m) }}
          >
            Flip
          </button>
        </div>
      )}
      {phase === 'recording' && <button className="btn big stop" onClick={() => recRef.current.stop()}>■ Stop</button>}
      {phase === 'checking' && <p className="card">Checking your clip…</p>}

      {phase === 'result' && result && (
        <section className="card">
          {result.source === 'upload' && <div className="badge badge-unverified">Uploaded: not verified</div>}
          <AnalysisView analysis={result.analysis} />
          <div className="row gap">
            <button className="btn secondary" onClick={() => { setResult(null); openPreview() }}>Re-take</button>
            <button className="btn" onClick={() => nav('/')}>Done</button>
          </div>
        </section>
      )}

      {phase === 'error' && (
        <section className="card warn-card">
          <p>{error}</p>
          <button className="btn" onClick={() => openPreview()}>Try again</button>
        </section>
      )}

      {devUpload && (phase === 'idle' || phase === 'preview') && (
        <label className="dev-upload">
          DEV: upload test clip (not verified)
          <input type="file" accept="video/*" onChange={onUpload} />
        </label>
      )}
    </main>
  )
}
