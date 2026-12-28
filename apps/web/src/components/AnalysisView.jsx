import { findCriterion, t } from '../lib/checklist'
import { workText } from '../lib/workText'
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
// worker: Gemini writes its notes in English and only the advice and the tip in the worker's language, so a
// worker who reads Sinhala or Tamil sees what was found, not the English notes. Assessors get them translated.
export default function AnalysisView({ analysis, onSeek, toSeconds, hideMatches = false, lang = 'en', worker = false }) {
  const x = workText(lang).check
  const notes = !worker || lang === 'en'
  if (!analysis) return <p className="muted small">{x.none}</p>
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
        <span className={`pill ${q.lighting === 'ok' ? 'pill-covered' : 'pill-danger'}`}>{q.lighting === 'ok' ? x.lightOk : x.lightPoor}</span>
        <span className={`pill ${q.work_visible ? 'pill-covered' : 'pill-danger'}`}>{q.work_visible ? x.workVisible : x.workHidden}</span>
        <span className={`pill ${q.audio_clear ? 'pill-covered' : 'pill-danger'}`}>{q.audio_clear ? x.audioClear : x.audioUnclear}</span>
        <span className={`pill ${q.spoken_code_match ? 'pill-covered' : 'pill-danger'}`}>
          {q.spoken_code_match ? x.codeHeard : x.codeNotMatched(q.spoken_code_heard)}
        </span>
        {q.continuity === 'cut_suspected' && <span className="pill pill-danger">{x.cut}</span>}
      </div>

      {notes && analysis.summary && <p className="small">{analysis.summary}</p>}

      {!hideMatches && (analysis.matches || []).length > 0 && (
        <ul className="lines">
          {analysis.matches.map((m, i) => (
            <li key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
              <div className="cluster">
                <Stamp from={m.start} to={m.end} seek={seek} />
                <b>{m.criterion_id}</b>
                <span className={`pill num pill-${m.strength === 'strong' ? 'covered' : 'weak'}`}>
                  {x[m.strength] || m.strength} {Math.round((m.confidence || 0) * 100)}%
                </span>
              </div>
              <div className="muted small">{t(findCriterion(m.criterion_id)?.label, lang) || findCriterion(m.criterion_id)?.text}</div>
              {notes && <div className="small">{m.evidence}</div>}
            </li>
          ))}
        </ul>
      )}

      {analysis.gaps?.length > 0 && (
        <p className="muted small">{x.notShown} {(notes ? analysis.gaps.map((g) => g.missing) : [...new Set(analysis.gaps.map((g) => t(findCriterion(g.criterion_id)?.label, lang) || g.criterion_id))]).join('; ')}</p>
      )}

      {analysis.safety_flags?.length > 0 && (
        <div className="banner danger">
          <Icon name="alert" size={20} />
          <div className="body small">
            {analysis.safety_flags.map((f, i) => (
              <div key={i} className="cluster">
                <Stamp from={f.start} to={f.start} seek={seek} />
                <span>{notes ? `${x.safety} ${f.note}` : x.safetySeen}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {notes && q.issues?.length > 0 && <p className="muted small">{x.issues} {q.issues.join('; ')}</p>}

      {analysis.why_explanation?.present && (
        <div className="tile small" style={{ padding: 'var(--space-3) var(--space-4)' }}>
          <div className="cluster" style={{ alignItems: 'flex-start' }}>
            <Stamp from={analysis.why_explanation.start} to={analysis.why_explanation.end} seek={seek} />
            <span className="grow">{notes ? <><b>{x.why}</b> {analysis.why_explanation.summary}</> : x.whyGiven}</span>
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
          <div className="body small"><b>{x.tip}</b> {analysis.next_tip}</div>
        </div>
      )}
    </div>
  )
}
