// Wording is deliberate: the hash shows the file is unchanged since recording, not that it is real.
export default function IntegrityBadge({ clip }) {
  if (!clip.verified || clip.source !== 'in-app') {
    return <div className="badge badge-unverified">Uploaded: not verified</div>
  }
  const when = clip.recordedAt?.toDate ? clip.recordedAt.toDate().toLocaleString() : ''
  return (
    <div className="badge badge-verified">
      <b>Recorded in the app</b>
      <ul>
        <li>Spoken code: {clip.spokenCode} {clip.analysis?.quality?.spoken_code_match ? '✓ heard' : '✗ not heard'}</li>
        <li>Area: {clip.gpsArea?.label || 'not shared'}</li>
        <li>Server time: {when}</li>
        <li title={clip.sha256}>SHA-256: {clip.sha256?.slice(0, 16)}… (unchanged since recorded in the app)</li>
      </ul>
    </div>
  )
}
