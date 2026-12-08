import { Link } from 'react-router-dom'
import { coverage, totals } from '../lib/coverage'
import { t } from '../lib/checklist'
import StatusPill from './StatusPill'

// TODO (Antigravity): polish this screen: progress ring, unit drill-down, animations.
export default function CoverageMeter({ clips, lang = 'en' }) {
  const units = coverage(clips)
  const sum = totals(clips)
  const pct = sum.total ? Math.round((sum.covered / sum.total) * 100) : 0

  return (
    <section className="card">
      <h2>Coverage</h2>
      <div className="meter" aria-label={`${pct}% covered`}>
        <div className="meter-covered" style={{ width: `${(sum.covered / sum.total) * 100}%` }} />
        <div className="meter-weak" style={{ width: `${(sum.weak / sum.total) * 100}%` }} />
      </div>
      <p className="muted">
        {sum.covered} covered · {sum.weak} weak · {sum.missing} missing (of {sum.total} filmable criteria)
      </p>
      <ul className="units">
        {units.map((u) => (
          <li key={u.id}>
            <details>
              <summary>
                <span>
                  <b>{u.id}</b> {t(u.title, lang)}
                </span>
                <StatusPill status={u.status} />
              </summary>
              <ul className="criteria">
                {u.criteria.map((c) => (
                  <li key={c.id}>
                    <span>{t(c.label, lang) || c.text}</span>
                    {c.status === 'covered' ? (
                      <StatusPill status="covered" />
                    ) : (
                      <Link className="btn btn-small" to={`/record?c=${encodeURIComponent(c.id)}`}>
                        Film
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
