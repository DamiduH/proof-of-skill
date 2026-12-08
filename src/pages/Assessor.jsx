import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { allSubmittedClips, decide, getProfile } from '../lib/clips'
import { playbackUrl } from '../lib/supabase'
import { retakeMessage } from '../lib/gemini'
import { checklist, findCriterion, t } from '../lib/checklist'
import { toSeconds } from '../lib/coverage'
import AnalysisView from '../components/AnalysisView'
import IntegrityBadge from '../components/IntegrityBadge'
import StatusPill from '../components/StatusPill'

// STUB: works end to end but needs design polish (TODO Antigravity):
// candidate list, per-unit approve-all, keyboard shortcuts, filters.
export default function Assessor() {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(null)
  const [candidate, setCandidate] = useState('')
  const [error, setError] = useState('')

  const load = () => allSubmittedClips().then(setClips).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const candidates = useMemo(() => [...new Set((clips || []).map((c) => c.uid))], [clips])
  const selected = candidate || candidates[0]
  const mine = (clips || []).filter((c) => c.uid === selected)

  if (claims.app_role !== 'assessor') {
    return <main className="page"><p className="warn">Assessor access only. Run scripts/set-claims.mjs --assessor &lt;email&gt;.</p></main>
  }
  if (!clips) return <main className="page"><p>{error || 'Loading…'}</p></main>

  return (
    <main className="page wide">
      <header className="row">
        <h1>Assessor review</h1>
        <div className="row gap">
          {selected && <Link to={`/export/${selected}`}>Export PDF</Link>}
          <Link to="/">Home</Link>
        </div>
      </header>
      {candidates.length > 1 && (
        <select value={selected} onChange={(e) => setCandidate(e.target.value)}>
          {candidates.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      )}
      {!mine.length && <p className="muted">No submitted portfolios yet.</p>}
      {checklist.units.map((u) => {
        const unitClips = mine.filter((c) => c.unitId === u.id)
        if (!unitClips.length) return null
        return (
          <section key={u.id} className="card">
            <h2>{u.id} · {t(u.title, 'en')}</h2>
            {unitClips.map((c) => (
              <ClipReview key={c.docId} clip={c} assessorUid={user.uid} onDone={load} />
            ))}
          </section>
        )
      })}
      {error && <p className="warn">{error}</p>}
    </main>
  )
}

function ClipReview({ clip, assessorUid, onDone }) {
  const videoRef = useRef(null)
  const [url, setUrl] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const criterion = findCriterion(clip.criterionId)

  useEffect(() => {
    playbackUrl(clip.storagePath).then(setUrl).catch(() => setUrl(null))
  }, [clip.storagePath])

  const seek = (s) => {
    if (!videoRef.current) return
    videoRef.current.currentTime = s
    videoRef.current.play()
  }

  async function act(status) {
    setBusy(true)
    try {
      let workerMessage = ''
      if (status === 'rejected') {
        const profile = await getProfile(clip.uid)
        workerMessage = await retakeMessage({ reason, criterion, language: profile?.language || 'en' })
      }
      await decide(clip.docId, { status, reason, workerMessage, assessorUid })
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="clip">
      <h3>{clip.criterionId} <span className="muted">{criterion?.text}</span></h3>
      <div className="clip-grid">
        <div>
          {url ? <video ref={videoRef} src={url} controls playsInline /> : <p className="muted">Video not available ({clip.uploadError || 'no file'})</p>}
          <IntegrityBadge clip={clip} />
        </div>
        <div>
          <AnalysisView analysis={clip.analysis} onSeek={seek} toSeconds={toSeconds} />
          {clip.decision ? (
            <p><StatusPill status={clip.decision.status} /> {clip.decision.reason}</p>
          ) : (
            <div className="decide">
              <input placeholder="Reason (needed to reject)" value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="row gap">
                <button className="btn" disabled={busy} onClick={() => act('approved')}>Approve</button>
                <button className="btn danger" disabled={busy || !reason} onClick={() => act('rejected')}>Reject</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
