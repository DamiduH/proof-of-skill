import { isManipulated } from '@pos/shared/analysis'
import { deskText } from '../lib/deskText'
import { fmtMoment } from '../lib/assessor'
import Icon from './Icon'

// Wording (lib/deskText.js, `proof`) is deliberate: the hash shows the file is unchanged since recording, not that it is real.
const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '?')

// One fact. ok=true shows a green check, ok=false a red alert and red bold text, ok=undefined plain.
function Fact({ ok, children, ...rest }) {
  const tone = ok === false ? 'var(--danger-text)' : ok === true ? 'var(--success-text)' : undefined
  return (
    <li {...rest} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start', ...(ok === false && { color: tone, fontWeight: 'var(--weight-bold)' }) }}>
      {ok !== undefined && <Icon name={ok ? 'check' : 'alert'} size={16} style={{ flex: 'none', marginTop: 3, color: tone }} />}
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</span>
    </li>
  )
}

export default function IntegrityBadge({ clip, hashCheck = null, onCheckHash = null, lang = 'en' }) {
  const x = deskText(lang).proof
  if (!clip.verified || clip.source !== 'in-app') {
    return (
      <div className="banner danger">
        <Icon name="alert" size={20} />
        <div className="body">
          <strong>{x.uploaded}</strong>
          {clip.originalSha256 && (
            <ul className="lines compact small">
              <Fact>{x.fileArea}: {clip.gpsArea?.label ? `${clip.gpsArea.label} (${clip.gpsArea.precision || x.coarse})` : x.noArea}</Fact>
              <Fact>{x.removed}</Fact>
            </ul>
          )}
        </div>
      </div>
    )
  }

  const when = fmtMoment(clip.recordedAt, lang)
  const q = clip.analysis?.quality || {}
  const sc = clip.serverChecks
  const cut = q.continuity === 'cut_suspected'
  // Any failed check turns the whole badge amber so it can't be skimmed past as "all good".
  const flagged = isManipulated(clip.analysis)
  const failed = !q.spoken_code_match || cut || flagged || !sc || !sc.hashMatches || !sc.withinTimeWindow || hashCheck === 'changed'

  return (
    <div className={`banner ${failed ? 'warning' : 'success'}`}>
      <Icon name={failed ? 'alert' : 'shield'} size={20} />
      <div className="body">
        <strong>{x.inApp}{failed ? `: ${x.someFailed}` : ''}</strong>
        <ul className="lines compact small">
          <Fact ok={Boolean(q.spoken_code_match)}>
            {x.code} <span className="num">{clip.spokenCode}</span>:{' '}
            {q.spoken_code_match ? x.heard : x.notHeard(q.spoken_code_heard)}
          </Fact>
          <Fact>{x.area}: {clip.gpsArea?.label ? `${clip.gpsArea.label} (${clip.gpsArea.precision || x.coarse})` : x.notShared}</Fact>
          {flagged && <Fact ok={false}>{x.aimed}</Fact>}
          {cut && <Fact ok={false}>{x.cut}</Fact>}
          <Fact><span className="num">{x.time(when, fmtDuration(clip.durationSec))}</span></Fact>
          {!sc && <Fact ok={false}>{x.noServer}</Fact>}
          {sc && <Fact ok>{x.codeIssued}</Fact>}
          {sc && <Fact ok={Boolean(sc.hashMatches)}>{sc.hashMatches ? x.fileMatches : x.fileDiffers}</Fact>}
          {sc && (
            <Fact ok={Boolean(sc.withinTimeWindow)}>
              {sc.withinTimeWindow ? x.inTime(sc.secondsFromIssueToCheck) : x.late}
            </Fact>
          )}
          <Fact ok={hashCheck === 'match' ? true : hashCheck === 'changed' || hashCheck === 'error' ? false : undefined} title={clip.sha256}>
            SHA-256: <span className="num" style={{ fontFamily: 'var(--font-mono)' }}>{clip.sha256?.slice(0, 16)}…</span> {x.unchanged}
            {hashCheck ? (
              <> — {x.hash[hashCheck]}</>
            ) : (
              onCheckHash && (
                <>
                  {' '}
                  <button type="button" className="link small" onClick={onCheckHash}>{x.checkNow}</button>
                </>
              )
            )}
          </Fact>
        </ul>
      </div>
    </div>
  )
}
