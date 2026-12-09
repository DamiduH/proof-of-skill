import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { allSubmittedClips, decideItem, getProfile } from '../lib/clips'
import { playbackUrlFor } from '../lib/evidence'
import { composeRetake, LANGUAGE_NAMES } from '../lib/gemini'
import { checklist, t, unitCriteria } from '../lib/checklist'
import { toSeconds } from '../lib/coverage'
import { sha256Hex } from '../lib/integrity'
import { englishReason, itemDecision, isApproved, REJECT_REASONS, reviewItems } from '../lib/review'
import AnalysisView from '../components/AnalysisView'
import Icon from '../components/Icon'
import IntegrityBadge from '../components/IntegrityBadge'
import StatusPill from '../components/StatusPill'

const firstChar = (s) => ([...(String(s || '').trim())][0] || '?').toUpperCase()

// Step 7-8 of the loop: the assessor reviews each submitted clip per NCS unit and
// approves or rejects every item (criterion) it gives evidence for.
export default function Assessor() {
  const { user, claims } = useAuth()
  const [clips, setClips] = useState(null)
  const [profiles, setProfiles] = useState({})
  const [candidate, setCandidate] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('pending') // 'pending' | 'all'
  const [activeKey, setActiveKey] = useState('')
  const [error, setError] = useState('')
  const actionRefs = useRef({})

  const load = () => allSubmittedClips().then(setClips).catch((e) => setError(e.message))
  useEffect(() => {
    if (claims.app_role === 'assessor') load()
  }, [claims.app_role])

  const candidates = useMemo(() => [...new Set((clips || []).map((c) => c.uid))], [clips])
  useEffect(() => {
    candidates.forEach((uid) => {
      if (profiles[uid] !== undefined) return
      getProfile(uid)
        .then((p) => setProfiles((all) => ({ ...all, [uid]: p })))
        .catch(() => setProfiles((all) => ({ ...all, [uid]: null })))
    })
  }, [candidates]) // eslint-disable-line react-hooks/exhaustive-deps

  const candidateMeta = useMemo(() => {
    const map = {}
    for (const uid of candidates) {
      const list = (clips || []).filter((c) => c.uid === uid)
      let pending = 0
      for (const c of list) {
        for (const i of reviewItems(c)) {
          if (!itemDecision(c, i.criterionId)) pending++
        }
      }
      map[uid] = { pending, name: profiles[uid]?.name || uid.slice(0, 8) }
    }
    return map
  }, [candidates, clips, profiles])

  const filteredCandidates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return candidates.filter((uid) => {
      const m = candidateMeta[uid]
      if (filter === 'pending' && m.pending === 0) return false
      if (q && !m.name.toLowerCase().includes(q) && !uid.toLowerCase().includes(q)) return false
      return true
    })
  }, [candidates, candidateMeta, filter, query])

  const selected = filteredCandidates.includes(candidate) ? candidate : (filteredCandidates[0] || candidates[0] || '')
  const mine = useMemo(() => (clips || []).filter((c) => c.uid === selected), [clips, selected])
  const profile = profiles[selected]

  const itemKeys = useMemo(() => {
    const keys = []
    for (const u of checklist.units) {
      for (const c of mine.filter((x) => x.unitId === u.id)) {
        for (const i of reviewItems(c)) {
          keys.push(`${c.docId}:${i.criterionId}`)
        }
      }
    }
    return keys
  }, [mine])

  const currentKey = itemKeys.includes(activeKey) ? activeKey : (itemKeys[0] || '')

  // Keyboard shortcuts: J/K next/previous item, A approve, R reject. No animation on keyboard actions.
  useEffect(() => {
    function onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (!itemKeys.length) return

      const key = e.key.toLowerCase()
      if (key === 'j' || key === 'k') {
        e.preventDefault()
        const idx = itemKeys.indexOf(currentKey)
        const nextIdx = key === 'j'
          ? Math.min(itemKeys.length - 1, idx + 1)
          : Math.max(0, idx - 1)
        const nextKey = itemKeys[nextIdx]
        setActiveKey(nextKey)
        actionRefs.current[nextKey]?.el?.scrollIntoView({ block: 'nearest' })
      } else if (key === 'a') {
        const handler = actionRefs.current[currentKey]
        if (handler?.approve) {
          e.preventDefault()
          handler.approve()
        }
      } else if (key === 'r') {
        const handler = actionRefs.current[currentKey]
        if (handler?.reject) {
          e.preventDefault()
          handler.reject()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentKey, itemKeys])

  // Replace one clip in place after a decision, so the page doesn't jump.
  const patch = (docId, decision) => setClips((all) => all.map((c) => (c.docId === docId ? { ...c, decision } : c)))

  if (claims.app_role !== 'assessor') {
    return (
      <main className="page stack">
        <div className="topbar">
          <Link className="icon-btn back" to="/" aria-label="Back to home"><Icon name="chevron-left" /></Link>
        </div>
        <div className="banner danger" role="alert">
          <Icon name="alert" size={20} />
          <div className="body">
            <strong>Assessor access only</strong>
            <span className="small">Run <code>scripts/set-claims.mjs --assessor &lt;email&gt;</code> to grant access.</span>
          </div>
        </div>
      </main>
    )
  }

  if (!clips) {
    if (error) {
      return (
        <main className="page stack">
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body"><strong>Could not load portfolios</strong><span className="small">{error}</span></div>
          </div>
        </main>
      )
    }
    return (
      <div className="desk" aria-busy="true" aria-label="Loading assessor review">
        <div className="shell">
          <aside className="sidebar">
            <div className="skeleton" style={{ height: 32, width: '70%' }} />
            <div className="skeleton" style={{ height: 38 }} />
            <div className="skeleton" style={{ height: 52 }} />
            <div className="skeleton" style={{ height: 52 }} />
          </aside>
          <main className="main">
            <div className="main-inner stack">
              <div className="skeleton" style={{ height: 48, width: '40%' }} />
              <div className="skeleton" style={{ height: 84 }} />
              <div className="skeleton" style={{ height: 320 }} />
            </div>
          </main>
        </div>
      </div>
    )
  }

  const counts = { pending: 0, approved: 0, rejected: 0 }
  for (const c of mine) for (const i of reviewItems(c)) counts[itemDecision(c, i.criterionId)?.status || 'pending']++

  return (
    <div className="desk">
      <div className="shell">
        <aside className="sidebar">
          <div className="spread">
            <div className="brandmark">
              <img className="brand-logo" src="/logo.png" alt="bluetick" width={109} height={24} style={{ height: 24 }} />
            </div>
            <Link className="icon-btn" to="/" aria-label="Worker home">
              <Icon name="home" size={18} />
            </Link>
          </div>

          <label className="field">
            <span className="sr-only">Search candidates</span>
            <input
              className="input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search candidates…"
            />
          </label>

          <div className="segmented sm" role="group" aria-label="Filter candidates">
            <button type="button" aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')}>Pending</button>
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
          </div>

          <nav className="stack-sm" aria-label="Candidates">
            {filteredCandidates.map((uid) => {
              const m = candidateMeta[uid]
              return (
                <button
                  key={uid}
                  type="button"
                  className="nav-item"
                  aria-current={selected === uid ? 'true' : undefined}
                  onClick={() => setCandidate(uid)}
                >
                  <span className="icon-tile sm soft">{firstChar(m.name)}</span>
                  <span className="grow">
                    <span className="title">{m.name}</span>
                    <span className="meta num">{m.pending ? `${m.pending} to review` : 'All reviewed'}</span>
                  </span>
                </button>
              )
            })}
            {!filteredCandidates.length && (
              <p className="muted small" style={{ padding: 'var(--space-3)' }}>
                {candidates.length ? 'No candidates match this filter.' : 'No submitted portfolios yet.'}
              </p>
            )}
          </nav>
        </aside>

        <main className="main">
          <div className="main-inner stack">
            {error && (
              <div className="banner danger" role="alert">
                <Icon name="alert" size={20} />
                <div className="body small">{error}</div>
              </div>
            )}

            {selected ? (
              <>
                <div className="spread wrap">
                  <div className="stack-sm" style={{ gap: 2 }}>
                    <h1>{candidateMeta[selected]?.name}</h1>
                    {profile && (
                      <p className="muted small">
                        Writes in {LANGUAGE_NAMES[profile.language] || 'English'}
                      </p>
                    )}
                  </div>
                  <div className="cluster">
                    <span className="xsmall muted">
                      <span className="kbd">J</span> <span className="kbd">K</span> move · <span className="kbd">A</span> approve · <span className="kbd">R</span> reject
                    </span>
                    <Link className="btn secondary" to={`/export/${selected}`}>
                      <Icon name="download" size={18} />
                      Portfolio PDF
                    </Link>
                  </div>
                </div>

                <div className="stats">
                  <div className="stat"><div className="label">To review</div><div className="value">{counts.pending}</div></div>
                  <div className="stat"><div className="label">Approved</div><div className="value">{counts.approved}</div></div>
                  <div className="stat"><div className="label">Sent back</div><div className="value">{counts.rejected}</div></div>
                  <div className="stat"><div className="label">Experience</div><div className="value">{profile?.yearsExperience ?? '?'} yrs</div></div>
                </div>

                {!mine.length && (
                  <div className="card empty">
                    <Icon name="video" size={28} />
                    <p className="small">No submitted clips for this candidate yet.</p>
                  </div>
                )}

                {checklist.units.map((u) => {
                  const unitClips = mine.filter((c) => c.unitId === u.id)
                  if (!unitClips.length) return null
                  const all = unitCriteria(u.id)
                  const done = all.filter((c) => isApproved(c.id, unitClips)).length
                  return (
                    <section key={u.id} className="card">
                      <header className="spread wrap">
                        <h2>{u.id} — {t(u.title, 'en')}</h2>
                        <div className="cluster">
                          <span className="small muted num">{done}/{all.length} criteria approved</span>
                          {done > 0 && (
                            <Link className="btn secondary sm" to={`/export/${selected}?unit=${u.id}`}>
                              <Icon name="download" size={16} />
                              Unit PDF
                            </Link>
                          )}
                        </div>
                      </header>
                      {unitClips.map((c) => (
                        <ClipReview
                          key={c.docId}
                          clip={c}
                          profile={profile}
                          assessorUid={user.uid}
                          activeKey={currentKey}
                          onFocusItem={setActiveKey}
                          registerActions={(k, api) => {
                            if (api) actionRefs.current[k] = api
                            else delete actionRefs.current[k]
                          }}
                          onDecided={patch}
                          onError={setError}
                        />
                      ))}
                    </section>
                  )
                })}
              </>
            ) : (
              <div className="card empty">
                <Icon name="users" size={32} />
                <h3>No submitted portfolios</h3>
                <p className="small">Portfolios appear here after a worker sends their clips for review.</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

function ClipReview({ clip, profile, assessorUid, activeKey, onFocusItem, registerActions, onDecided, onError }) {
  const videoRef = useRef(null)
  const [url, setUrl] = useState(null)
  const [hash, setHash] = useState(null) // null | 'checking' | 'match' | 'changed' | 'error'

  useEffect(() => {
    playbackUrlFor(clip).then(setUrl).catch(() => setUrl(null))
  }, [clip.docId, clip.storagePath]) // eslint-disable-line react-hooks/exhaustive-deps

  const seek = (s) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = s
    v.play().catch(() => {})
    v.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  // Re-hash the stored file and compare with the hash taken on the phone at recording time.
  async function checkHash() {
    setHash('checking')
    try {
      const blob = await (await fetch(url)).blob()
      setHash((await sha256Hex(blob)) === clip.sha256 ? 'match' : 'changed')
    } catch {
      setHash('error')
    }
  }

  async function save(criterionId, item) {
    try {
      onDecided(clip.docId, await decideItem(clip, criterionId, item, assessorUid))
    } catch (e) {
      onError(e.message || String(e))
    }
  }

  return (
    <article className="clip">
      <div className="clip-grid">
        <div className="clip-media">
          {url ? (
            <video ref={videoRef} src={url} controls playsInline preload="metadata" />
          ) : (
            <div className="tile empty" style={{ minHeight: 200 }}>
              <Icon name="video" size={28} />
              <p className="muted small">Video not available ({clip.uploadError || 'no file'})</p>
            </div>
          )}
          <IntegrityBadge clip={clip} hashCheck={hash} onCheckHash={url && clip.sha256 ? checkHash : null} />
        </div>
        <div className="grow">
          <AnalysisView analysis={clip.analysis} onSeek={seek} toSeconds={toSeconds} hideMatches />
          <ul className="review-list">
            {reviewItems(clip).map((item) => {
              const key = `${clip.docId}:${item.criterionId}`
              return (
                <ReviewItem
                  key={item.criterionId}
                  itemKey={key}
                  isActive={activeKey === key}
                  onActivate={() => onFocusItem(key)}
                  registerActions={registerActions}
                  item={item}
                  decision={itemDecision(clip, item.criterionId)}
                  legacy={Boolean(clip.decision && !clip.decision.items)}
                  language={profile?.language || 'en'}
                  onSeek={seek}
                  onSave={(d) => save(item.criterionId, d)}
                />
              )
            })}
          </ul>
        </div>
      </div>
    </article>
  )
}

function ReviewItem({ itemKey, isActive, onActivate, registerActions, item, decision, legacy, language, onSeek, onSave }) {
  const [mode, setMode] = useState('idle') // idle | reject | preview
  const [codes, setCodes] = useState([])
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [method, setMethod] = useState('')
  const [busy, setBusy] = useState(false)
  const itemRef = useRef(null)
  const { criterion, matches, target } = item

  const toggle = (code) => setCodes((cs) => (cs.includes(code) ? cs.filter((c) => c !== code) : [...cs, code]))

  async function run(fn) {
    setBusy(true)
    try { await fn() } finally { setBusy(false) }
  }

  const approve = () => run(() => onSave({ status: 'approved', reason: '', reasonCodes: [], workerMessage: '', workerLanguage: language }))
  const undo = () => run(() => onSave(null))

  useEffect(() => {
    registerActions(itemKey, {
      el: itemRef.current,
      approve: !decision && mode === 'idle' && !busy ? approve : null,
      reject: !decision && mode === 'idle' && !busy ? () => setMode('reject') : null,
    })
    return () => registerActions(itemKey, null)
  }) // keeps keyboard bindings fresh for current state

  const preview = () =>
    run(async () => {
      const r = await composeRetake({ codes, note, criterion, language, reasons: REJECT_REASONS })
      setMessage(r.text)
      setMethod(r.method)
      setMode('preview')
    })

  const send = () =>
    run(async () => {
      await onSave({
        status: 'rejected',
        reason: englishReason(codes, note),
        reasonCodes: codes,
        workerMessage: message.trim(),
        workerLanguage: language,
      })
      setMode('idle')
    })

  const statusClass = decision?.status === 'approved' ? 'is-approved' : decision?.status === 'rejected' ? 'is-rejected' : ''

  return (
    <li
      ref={itemRef}
      onClick={onActivate}
      className={`review-item ${statusClass} ${isActive ? 'is-active' : ''}`}
    >
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="cluster">
            <b>{criterion.id}</b>
            {target && <span className="pill pill-target no-dot">asked for</span>}
          </div>
          <div className="small" style={{ marginTop: 4 }}>{criterion.text}</div>
        </div>
        {decision && <StatusPill status={decision.status} />}
      </div>

      {matches.length ? (
        matches.map((m, i) => (
          <div key={i} className="review-evidence">
            <button type="button" className="stamp" onClick={() => onSeek(toSeconds(m.start))}>
              <Icon name="play" size={12} />
              {m.start}–{m.end}
            </button>
            <span className={`pill num pill-${m.strength === 'strong' ? 'covered' : 'weak'}`}>
              {m.strength} {Math.round((m.confidence || 0) * 100)}%
            </span>
            <span>{m.evidence}</span>
          </div>
        ))
      ) : (
        <div className="banner warning">
          <Icon name="alert" size={18} />
          <div className="body small">Gemini found no evidence for this criterion in the clip. Watch it before deciding.</div>
        </div>
      )}

      {decision ? (
        <div className="stack-sm small">
          {decision.status === 'rejected' && (
            <>
              <div><b>Reason:</b> {decision.reason}</div>
              {decision.workerMessage && <div lang={decision.workerLanguage}><b>Sent to worker:</b> {decision.workerMessage}</div>}
            </>
          )}
          {!legacy && (
            <div>
              <button type="button" className="link small" disabled={busy} onClick={undo}>Change decision</button>
            </div>
          )}
        </div>
      ) : mode === 'idle' ? (
        <div className="cluster">
          <button type="button" className="btn success sm" disabled={busy} onClick={approve}>
            <Icon name="check" size={16} />
            Approve
            {isActive && <span className="kbd" style={{ borderColor: 'rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.18)', color: 'inherit' }}>A</span>}
          </button>
          <button type="button" className="btn danger sm" disabled={busy} onClick={() => setMode('reject')}>
            Reject…
            {isActive && <span className="kbd" style={{ borderColor: 'rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.18)', color: 'inherit' }}>R</span>}
          </button>
        </div>
      ) : mode === 'reject' ? (
        <div className="stack-sm">
          <div className="cluster">
            {REJECT_REASONS.map((r) => (
              <button
                key={r.code}
                type="button"
                className="chip-pick"
                aria-pressed={codes.includes(r.code)}
                onClick={() => toggle(r.code)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Note to the worker (English, optional)…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="cluster">
            <button type="button" className="btn danger sm" disabled={busy || (!codes.length && !note.trim())} onClick={preview}>
              {busy ? 'Writing…' : `Preview message in ${LANGUAGE_NAMES[language] || 'English'}`}
            </button>
            <button type="button" className="link small" onClick={() => setMode('idle')}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="stack-sm">
          <p className="small muted">
            Re-take request the worker will see
            {method === 'gemini' ? ' (note translated by Gemini, please check)' : method === 'english-note' ? ' (translation failed: note left in English)' : ''}:
          </p>
          <textarea className="textarea" rows={3} lang={language} value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="cluster">
            <button type="button" className="btn danger sm" disabled={busy || !message.trim()} onClick={send}>Send re-take request</button>
            <button type="button" className="link small" onClick={() => setMode('reject')}>Back</button>
          </div>
        </div>
      )}
    </li>
  )
}
