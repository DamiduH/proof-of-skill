import { findCriterion } from '../lib/checklist'

function Stamp({ from, to, seek }) {
  if (!from) return null
  return (
    <button type="button" className="stamp" onClick={() => seek?.(from)} disabled={!seek}>
      {to && to !== from ? `${from}–${to}` : from}
    </button>
  )
}

// Shows one Gemini analysis. onSeek(seconds) makes timestamps clickable (assessor view).
// hideMatches: the assessor view lists matches itself, one decision row per criterion.
export default function AnalysisView({ analysis, onSeek, toSeconds, hideMatches = false }) {
  if (!analysis) return <p className="muted">Not checked yet.</p>
  const q = analysis.quality || {}
  const seek = onSeek && toSeconds ? (mmss) => onSeek(toSeconds(mmss)) : null

  return (
    <div className="analysis">
      {analysis._sample && <p className="note">Sample result (VITE_USE_SAMPLE_ANALYSIS=true)</p>}
      <div className="chips">
        <span className={`chip ${q.lighting === 'ok' ? 'ok' : 'bad'}`}>Light {q.lighting}</span>
        <span className={`chip ${q.work_visible ? 'ok' : 'bad'}`}>Work {q.work_visible ? 'visible' : 'not visible'}</span>
        <span className={`chip ${q.audio_clear ? 'ok' : 'bad'}`}>Audio {q.audio_clear ? 'clear' : 'unclear'}</span>
        <span className={`chip ${q.spoken_code_match ? 'ok' : 'bad'}`}>
          Code {q.spoken_code_match ? 'heard' : `not matched${q.spoken_code_heard ? ` (heard ${q.spoken_code_heard})` : ''}`}
        </span>
        {q.continuity === 'cut_suspected' && <span className="chip bad">Possible cut</span>}
      </div>
      {analysis.summary && <p>{analysis.summary}</p>}
      {!hideMatches && <ul className="matches">
        {(analysis.matches || []).map((m, i) => (
          <li key={i}>
            <Stamp from={m.start} to={m.end} seek={seek} /> <b>{m.criterion_id}</b>{' '}
            <span className={`pill pill-${m.strength === 'strong' ? 'covered' : 'weak'}`}>
              {m.strength} {Math.round((m.confidence || 0) * 100)}%
            </span>
            <div className="muted">{findCriterion(m.criterion_id)?.text}</div>
            <div>{m.evidence}</div>
          </li>
        ))}
      </ul>}
      {analysis.gaps?.length > 0 && (
        <p className="muted">Not shown: {analysis.gaps.map((g) => g.missing).join('; ')}</p>
      )}
      {analysis.safety_flags?.length > 0 && (
        <ul className="warn">
          {analysis.safety_flags.map((f, i) => (
            <li key={i}>
              <Stamp from={f.start} to={f.start} seek={seek} /> Safety: {f.note}
            </li>
          ))}
        </ul>
      )}
      {q.issues?.length > 0 && <p className="muted">Issues: {q.issues.join('; ')}</p>}
      {analysis.why_explanation?.present && (
        <p>
          <Stamp from={analysis.why_explanation.start} to={analysis.why_explanation.end} seek={seek} /> <b>Why:</b>{' '}
          {analysis.why_explanation.summary}
        </p>
      )}
      {analysis.retake_advice && <p className="warn">{analysis.retake_advice}</p>}
      {analysis.next_tip && <p className="muted">Tip: {analysis.next_tip}</p>}
    </div>
  )
}
