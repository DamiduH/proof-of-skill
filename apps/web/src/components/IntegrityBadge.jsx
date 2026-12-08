// Wording is deliberate: the hash shows the file is unchanged since recording, not that it is real.
const HASH_LABEL = {
  checking: 'checking…',
  match: '✓ matches the stored video',
  changed: '✗ stored video differs from the recording',
  error: 'could not check',
}

const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '?')

export default function IntegrityBadge({ clip, hashCheck = null, onCheckHash = null }) {
  if (!clip.verified || clip.source !== 'in-app') {
    return <div className="badge badge-unverified">Uploaded: not verified</div>
  }
  const when = clip.recordedAt?.toDate ? clip.recordedAt.toDate().toLocaleString() : ''
  const q = clip.analysis?.quality || {}
  return (
    <div className="badge badge-verified">
      <b>Recorded in the app</b>
      <ul>
        <li>
          Spoken code {clip.spokenCode}:{' '}
          {q.spoken_code_match ? '✓ heard' : `✗ not heard${q.spoken_code_heard ? ` (heard ${q.spoken_code_heard})` : ''}`}
        </li>
        <li>Area: {clip.gpsArea?.label ? `${clip.gpsArea.label} (${clip.gpsArea.precision || 'coarse'})` : 'not shared'}</li>
        {q.continuity === 'cut_suspected' && <li className="hash-changed">Gemini suspects a cut in the video</li>}
        <li>Server time: {when} · length {fmtDuration(clip.durationSec)}</li>
        {clip.serverChecks && (
          <li>
            Server checks: code issued by the server ·{' '}
            {clip.serverChecks.hashMatches ? "✓ stored file matches the phone's hash" : '✗ hash differs'} ·{' '}
            {clip.serverChecks.withinTimeWindow
              ? `✓ checked ${clip.serverChecks.secondsFromIssueToCheck}s after the code was issued`
              : '✗ checked after the code expired'}
          </li>
        )}
        <li title={clip.sha256}>
          SHA-256: {clip.sha256?.slice(0, 16)}… (unchanged since recorded in the app)
          {hashCheck ? (
            <span className={`hash-${hashCheck}`}> {HASH_LABEL[hashCheck]}</span>
          ) : (
            onCheckHash && (
              <>
                {' '}
                <button type="button" className="link small" onClick={onCheckHash}>Check now</button>
              </>
            )
          )}
        </li>
      </ul>
    </div>
  )
}
