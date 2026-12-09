import { useState } from 'react'
import { Link } from 'react-router-dom'
import { coverage, totals } from '../lib/coverage'
import { t } from '../lib/checklist'
import Icon from './Icon'
import StatusPill from './StatusPill'

const UNIT_ICON = {
  covered: ['check', 'success'],
  weak: ['alert', 'warning'],
  missing: ['circle', 'neutral'],
}

// Units as expandable rows. Each opens its filmable criteria, with a status or a Film button.
export default function CoverageMeter({ clips, lang = 'en' }) {
  const units = coverage(clips)
  const sum = totals(clips)
  const [open, setOpen] = useState(null)
  const pct = (n) => `${sum.total ? (n / sum.total) * 100 : 0}%`

  return (
    <section aria-labelledby="units-title">
      <div className="spread" style={{ margin: 'var(--space-8) 0 var(--space-3)' }}>
        <h2 id="units-title" style={{ fontSize: 'var(--text-lg)' }}>Units</h2>
        <span className="small muted num">{sum.covered} of {sum.total} shown</span>
      </div>

      <div className="meter" role="img" aria-label={`${sum.covered} covered, ${sum.weak} weak, ${sum.missing} missing`}>
        <div className="meter-covered" style={{ width: pct(sum.covered) }} />
        <div className="meter-weak" style={{ width: pct(sum.weak) }} />
      </div>
      <div className="meter-legend" style={{ marginBottom: 'var(--space-4)' }}>
        <span className="num"><i style={{ background: 'var(--brand)' }} />{sum.covered} covered</span>
        <span className="num"><i style={{ background: 'var(--warning)' }} />{sum.weak} weak</span>
        <span className="num"><i style={{ background: 'var(--gray-300)' }} />{sum.missing} missing</span>
      </div>

      <ul className="rows">
        {units.map((u) => {
          const [icon, tone] = UNIT_ICON[u.status] || UNIT_ICON.missing
          const isOpen = open === u.id
          return (
            <li key={u.id}>
              <button
                type="button"
                className="row-item"
                aria-expanded={isOpen}
                aria-controls={`unit-${u.id}`}
                onClick={() => setOpen(isOpen ? null : u.id)}
              >
                <span className={`icon-tile ${tone}`}><Icon name={icon} /></span>
                <span className="body">
                  <span className="title" lang={lang}>{t(u.title, lang)}</span>
                  <span className="meta num">{u.id} — {u.covered} of {u.total} shown</span>
                </span>
                <span className="trail"><Icon name="chevron-down" size={20} className="chev" /></span>
              </button>
              {isOpen && (
                <div className="row-panel" id={`unit-${u.id}`}>
                  <ul className="lines">
                    {u.criteria.map((c) => (
                      <li key={c.id}>
                        <span className="grow small" lang={lang}>{t(c.label, lang) || c.text}</span>
                        {c.status === 'covered' ? (
                          <StatusPill status="covered" />
                        ) : (
                          <Link className={`btn sm ${c.status === 'weak' ? 'tonal' : ''}`} to={`/record?c=${encodeURIComponent(c.id)}`}>
                            <Icon name="video" size={18} />
                            {c.status === 'weak' ? 'Again' : 'Film'}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
