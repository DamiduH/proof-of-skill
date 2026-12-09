import { useState } from 'react'
import { Link } from 'react-router-dom'
import { coverage, totals } from '../lib/coverage'
import { t } from '../lib/checklist'
import Icon from './Icon'
import StatusPill from './StatusPill'

const UNITS_SHOWN = 4

const DOT_LABEL = { covered: 'All shown', weak: 'Some shown', missing: 'Not started' }

// Units as one grouped list. Each row opens its filmable criteria, with a status or a Film button.
// Overall progress lives in the Home header, so this list shows only per-unit counts.
export default function CoverageMeter({ clips, lang = 'en' }) {
  const units = coverage(clips)
  const sum = totals(clips)
  const [open, setOpen] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const hidden = units.length - UNITS_SHOWN
  const visible = showAll || hidden <= 0 ? units : units.slice(0, UNITS_SHOWN)

  return (
    <section className="home-section" aria-labelledby="units-title">
      <div className="head">
        <h2 id="units-title" className="section-label">Units</h2>
        <span className="count">{units.length}</span>
      </div>
      <ul className="group-list" aria-describedby="units-sum">
        {visible.map((u) => {
          const isOpen = open === u.id
          return (
            <li key={u.id}>
              <button
                type="button"
                className="group-row"
                aria-expanded={isOpen}
                aria-controls={`unit-${u.id}`}
                onClick={() => setOpen(isOpen ? null : u.id)}
              >
                <span className={`status-dot ${u.status}`} role="img" aria-label={DOT_LABEL[u.status] || DOT_LABEL.missing} />
                <span className="body">
                  <span className="title" lang={lang}>{t(u.title, lang)}</span>
                  <span className="meta">{u.id} · {u.covered} of {u.total} shown</span>
                </span>
                <span className="trail"><Icon name="chevron-down" size={20} className="chev" /></span>
              </button>
              {isOpen && (
                <div className="group-panel" id={`unit-${u.id}`}>
                  <ul className="lines">
                    {u.criteria.map((c) => (
                      <li key={c.id}>
                        <span className="grow" lang={lang}>{t(c.label, lang) || c.text}</span>
                        {c.status === 'covered' ? (
                          <StatusPill status="covered" />
                        ) : (
                          <Link className={`btn sm ${c.status === 'weak' ? 'tonal' : 'dark'}`} to={`/record?c=${encodeURIComponent(c.id)}`}>
                            <Icon name="video" size={18} />
                            {c.status === 'weak' ? 'Film again' : 'Film'}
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
        {hidden > 0 && (
          <li>
            <button type="button" className="group-row more-row" aria-expanded={showAll} onClick={() => { setShowAll(!showAll); if (showAll) setOpen((o) => (units.findIndex((u) => u.id === o) >= UNITS_SHOWN ? null : o)) }}>
              <span className="body"><span className="title">{showAll ? 'Show fewer units' : `Show all ${units.length} units`}</span></span>
              <span className="trail"><Icon name="chevron-down" size={20} className="chev" /></span>
            </button>
          </li>
        )}
      </ul>
      <p id="units-sum" className="sr-only">{sum.covered} of {sum.total} criteria shown.</p>
    </section>
  )
}
