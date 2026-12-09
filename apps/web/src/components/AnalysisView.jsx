import { findCriterion } from '../lib/checklist'
import Icon from './Icon'

function Stamp({ from, to, seek }) {
  if (!from) return null
  return (
    <button type="button" className="stamp" onClick={() => seek?.(from)} disabled={!seek}>
      {seek && <Icon name="play" size={12} />}
      {to && to !== from ? `${from}–${to}` : from}
    </button>
  )
}

// Shows one Gemini analysis. onSeek(seconds) makes timestamps clickable (assessor view).
// hideMatches: the assessor view lists matches itself, one decision row per criterion.
export default function AnalysisView({ analysis, onSeek, toSeconds, hideMatches = false }) {
  if (!analysis) return <p className="muted small">Not checked yet.</p>
  const q = analysis.quality || {}
  const seek = onSeek && toSeconds ? (mmss) => onSeek(toSeconds(mmss)) : null

  return (
    <div className="stack-sm">
      {analysis._sample && (
        <span className="pill pill-info no-dot" style={{ alignSelf: 'flex-start' }}>
          Sample result (VITE_USE_SAMPLE_ANALYSIS=true)
        </span>
      )}
      <div className="cluster">
        <span className={`pill ${q.lighting === 'ok' ? 'pill-covered' : 'pill-danger'}`}>Light {q.lighting}</span>
        <span className={`pill ${q.work_visible ? 'pill-covered' : 'pill-danger'}`}>Work {q.work_visible ? 'visible' : 'not visible'}</span>
        <span className={`pill ${q.audio_clear ? 'pill-covered' : 'pill-danger'}`}>Audio {q.audio_clear ? 'clear' : 'unclear'}</span>
        <span className={`pill ${q.spoken_code_match ? 'pill-covered' : 'pill-danger'}`}>
          Code {q.spoken_code_match ? 'heard' : `not matched${q.spoken_code_heard ? ` (heard ${q.spoken_code_heard})` : ''}`}
        </span>
        {q.continuity === 'cut_suspected' && <span className="pill pill-danger">Possible cut</span>}
      </div>

      {analysis.summary && <p className="small">{analysis.summary}</p>}

      {!hideMatches && (analysis.matches || []).length > 0 && (
        <ul className="lines">
          {analysis.matches.map((m, i) => (
            <li key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
              <div className="cluster">
                <Stamp from={m.start} to={m.end} seek={seek} />
                <b>{m.criterion_id}</b>
                <span className={`pill num pill-${m.strength === 'strong' ? 'covered' : 'weak'}`}>
                  {m.strength} {Math.round((m.confidence || 0) * 100)}%
                </span>
              </div>
              <div className="muted small">{findCriterion(m.criterion_id)?.text}</div>
              <div className="small">{m.evidence}</div>
            </li>
          ))}
        </ul>
      )}

      {analysis.gaps?.length > 0 && (
        <p className="muted small">Not shown: {analysis.gaps.map((g) => g.missing).join('; ')}</p>
      )}

      {analysis.safety_flags?.length > 0 && (
        <div className="banner danger">
          <Icon name="alert" size={20} />
          <div className="body small">
            {analysis.safety_flags.map((f, i) => (
              <div key={i} className="cluster">
                <Stamp from={f.start} to={f.start} seek={seek} />
                <span>Safety: {f.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {q.issues?.length > 0 && <p className="muted small">Issues: {q.issues.join('; ')}</p>}

      {analysis.why_explanation?.present && (
        <div className="tile small" style={{ padding: 'var(--space-3) var(--space-4)' }}>
          <div className="cluster" style={{ alignItems: 'flex-start' }}>
            <Stamp from={analysis.why_explanation.start} to={analysis.why_explanation.end} seek={seek} />
            <span className="grow"><b>Why:</b> {analysis.why_explanation.summary}</span>
          </div>
        </div>
      )}

      {analysis.retake_advice && (
        <div className="banner warning">
          <Icon name="retake" size={20} />
          <div className="body small">{analysis.retake_advice}</div>
        </div>
      )}

      {analysis.next_tip && (
        <div className="banner">
          <Icon name="info" size={20} />
          <div className="body small"><b>Tip:</b> {analysis.next_tip}</div>
        </div>
      )}
    </div>
  )
}
