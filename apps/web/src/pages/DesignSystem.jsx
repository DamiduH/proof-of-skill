import { useState } from 'react'
import Icon from '../components/Icon'
import { checklist, t, unitCriteria, instructionFor } from '../lib/checklist'
import './DesignSystem.css'

// Living reference for the design system at /design (no sign-in needed).
// Shows every token and component, plus target layouts for the worker phone screens and the
// assessor desk. Rules and the revamp plan: apps/web/DESIGN.md.

const SWATCHES = {
  Brand: [
    ['--blue-500', '#007ffd', 'brand · fills, icons, focus'],
    ['--blue-600', '#0564c2', 'brand deep · links, small text'],
    ['--gray-900', '#141414', 'ink · text'],
    ['--blue-50', '#eaf4ff', 'brand soft · info, selected'],
    ['--blue-300', '#75b6ff', 'highlight'],
  ],
  Neutrals: [
    ['--gray-0', '#ffffff', 'worker canvas'],
    ['--gray-50', '#f4f5f7', 'tiles, fields, desk canvas'],
    ['--gray-100', '#eceef1', 'hover, tracks'],
    ['--gray-200', '#e0e3e8', 'borders'],
    ['--gray-500', '#7b828d', 'placeholder only'],
    ['--gray-600', '#5a616c', 'muted text'],
  ],
  Status: [
    ['--green-500', '#1aa251', 'covered · approved'],
    ['--amber-500', '#f3a300', 'weak · check again'],
    ['--red-600', '#c62828', 'rejected · danger'],
    ['--red-500', '#e5383b', 'record dot only'],
  ],
}

const TYPE = [
  ['--text-3xl / 800', 'var(--text-3xl)', 800, 'Your skill, on record'],
  ['--text-2xl / 800', 'var(--text-2xl)', 800, 'Film your work'],
  ['--text-xl / 700', 'var(--text-xl)', 700, 'Next: show knife safety'],
  ['--text-lg / 700', 'var(--text-lg)', 700, 'Coverage'],
  ['--text-base / 500', 'var(--text-base)', 500, 'Body text is 17px for workers and 15px on the assessor desk.'],
  ['--text-sm / 500', 'var(--text-sm)', 500, 'Secondary text and hints.'],
  ['--text-xs / 700', 'var(--text-xs)', 700, 'PILLS AND LABELS'],
]

const TRADE_EMOJI = { cook: '🍳', electrician: '⚡', mason: '🧱', carpenter: '🪚', plumber: '🔧' }

function Section({ title, lead, children }) {
  return (
    <section className="ds-section">
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </section>
  )
}

function Phone({ caption, children }) {
  return (
    <div>
      <div className="ds-phone">
        <div className="ds-screen">
          <div className="ds-island" />
          {children}
        </div>
      </div>
      <p className="ds-caption">{caption}</p>
    </div>
  )
}

export default function DesignSystem() {
  const [lang, setLang] = useState('si')
  const [tab, setTab] = useState('home')
  const [replay, setReplay] = useState(0)
  const units = checklist.units.slice(0, 4)
  const unit = units[0]
  const crit = unit ? unitCriteria(unit.id) : []
  const next = crit[0]
  const instr = next ? instructionFor(next, 'en') : { show: 'Show the task', why: 'Say why you do it this way' }
  const emoji = TRADE_EMOJI[checklist.trade.id] || '🛠️'

  return (
    <div className="ds">
      <header className="ds-head">
        <div className="ds-head-inner stack">
          <div className="brandmark"><img className="brand-logo" src="/logo.png" alt="bluetick" width={118} height={26} /></div>
          <h1 style={{ fontSize: 'var(--text-3xl)', maxWidth: '18ch' }}>Design system</h1>
          <p className="lead" style={{ maxWidth: '60ch' }}>
            Blue, calm and certain. Built for electricians, masons, carpenters and cooks filming on their phones, and for
            government assessors reviewing evidence on a PC.
          </p>
          <div className="ds-grid" style={{ marginTop: 'var(--space-4)' }}>
            <div className="card flat"><h4>One thing per screen</h4><p className="small muted">Workers see one big action. Everything else is a tap away.</p></div>
            <div className="card flat"><h4>Readable in sunlight</h4><p className="small muted">17px text, 500 weight, 48px targets, status as colour + dot + word.</p></div>
            <div className="card flat"><h4>Dense where it helps</h4><p className="small muted">The assessor desk is compact, keyboard-friendly and shows the video beside the criteria.</p></div>
            <div className="card flat"><h4>Trust is visible</h4><p className="small muted">Integrity details are always shown in plain words, never hidden behind icons.</p></div>
          </div>
        </div>
      </header>

      <Section title="Colour" lead="Primitives live in tokens.css. Components use the semantic names (--brand, --surface, --text-muted…), never the raw hex.">
        <div className="stack">
          {Object.entries(SWATCHES).map(([group, list]) => (
            <div key={group}>
              <p className="eyebrow" style={{ marginBottom: 'var(--space-3)' }}>{group}</p>
              <div className="ds-swatches">
                {list.map(([token, hex, use]) => (
                  <div key={token} className="ds-swatch">
                    <div style={{ background: `var(${token})` }} />
                    <p><b>{hex}</b><br /><code>{token}</code><br /><span className="muted">{use}</span></p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="ds-grid">
            <div className="ds-swatch"><div style={{ background: 'var(--gradient-brand)', height: 96 }} /><p><code>--gradient-brand</code><br /><span className="muted">primary buttons, FAB</span></p></div>
            <div className="ds-swatch"><div style={{ background: 'var(--gradient-hero)', height: 96 }} /><p><code>--gradient-hero</code><br /><span className="muted">home header</span></p></div>
            <div className="ds-swatch"><div className="glow" style={{ height: 96 }} /><p><code>--gradient-glow</code><br /><span className="muted">sign-in, success moments</span></p></div>
          </div>
        </div>
      </Section>

      <Section title="Type" lead="Manrope for Latin, Noto Sans Sinhala and Noto Sans Tamil fill in their scripts. Sinhala and Tamil get taller lines and no negative tracking.">
        <div className="ds-panel ds-type">
          {TYPE.map(([label, size, weight, sample]) => (
            <div key={label}>
              <code>{label}</code>
              <span style={{ fontSize: size, fontWeight: weight, letterSpacing: weight >= 700 && size !== 'var(--text-xs)' ? 'var(--tracking-tight)' : undefined }}>{sample}</span>
            </div>
          ))}
          <div><code>Sinhala</code><span lang="si" style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>ඔබේ වැඩ පෙන්වන්න</span></div>
          <div><code>Tamil</code><span lang="ta" style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>உங்கள் வேலையைக் காட்டுங்கள்</span></div>
          <div><code>Mono</code><span className="timestamp">00:42–01:10</span></div>
        </div>
      </Section>

      <Section title="Buttons" lead="Pill shaped. One primary per screen. Worker main actions are .btn.lg.block (56px). Press shrinks to .97; hover only on mouse.">
        <div className="ds-grid">
          <div className="ds-panel stack">
            <span className="eyebrow">Variants</span>
            <div className="cluster">
              <button className="btn">Primary</button>
              <button className="btn secondary">Secondary</button>
              <button className="btn tonal">Tonal</button>
            </div>
            <div className="cluster">
              <button className="btn ghost">Ghost</button>
              <button className="btn danger">Reject</button>
              <button className="btn success"><Icon name="check" size={20} />Approve</button>
            </div>
            <div className="cluster">
              <button className="btn dark">Dark</button>
              <button className="btn" disabled>Disabled</button>
            </div>
          </div>
          <div className="ds-panel stack">
            <span className="eyebrow">Sizes</span>
            <button className="btn lg block"><Icon name="video" />Film this</button>
            <div className="cluster">
              <button className="btn">Medium 48</button>
              <button className="btn sm">Small 36</button>
            </div>
            <div className="cluster">
              <button className="icon-btn" aria-label="Close"><Icon name="close" /></button>
              <button className="icon-btn brand" aria-label="Add"><Icon name="plus" /></button>
              <button className="icon-btn plain" aria-label="Back"><Icon name="chevron-left" /></button>
              <button className="link">Text link <Icon name="chevron-right" size={18} /></button>
            </div>
          </div>
          <div className="ds-panel stack" style={{ background: 'var(--gradient-hero)' }}>
            <span className="eyebrow" style={{ color: '#fff' }}>On brand</span>
            <button className="btn on-brand lg block">Continue with Google</button>
            <button className="btn glass lg block">I am an assessor</button>
          </div>
        </div>
      </Section>

      <Section title="Inputs" lead="Filled grey fields, 56px, 16px+ text so phones never zoom. Labels sit above, always visible.">
        <div className="ds-grid">
          <div className="ds-panel">
            <span className="eyebrow">Language</span>
            <div className="segmented" role="group" aria-label="Language">
              {[['si', 'සිංහල'], ['ta', 'தமிழ்'], ['en', 'English']].map(([k, label]) => (
                <button key={k} aria-pressed={lang === k} onClick={() => setLang(k)} lang={k}>{label}</button>
              ))}
            </div>
          </div>
          <div className="ds-panel">
            <label className="field">
              <span className="label">Years working as a {t(checklist.trade.name, 'en').toLowerCase()}</span>
              <input className="input" inputMode="decimal" placeholder="e.g. 6" />
              <span className="hint">Level {checklist.trade.nvq_level} needs 4 years of direct experience.</span>
            </label>
          </div>
          <div className="ds-panel">
            <label className="field">
              <span className="label">Candidate</span>
              <select className="select" defaultValue="a"><option value="a">Nimal Perera</option><option value="b">Kumar Selvam</option></select>
            </label>
            <label className="field">
              <span className="label">Note to the worker</span>
              <textarea className="textarea" placeholder="Optional, in English" rows={2} />
            </label>
          </div>
        </div>
      </Section>

      <Section title="Lists and status" lead="Rows are grey tiles with an icon tile, a title, one line of meta and a trailing status or chevron. Status is always colour + dot + word.">
        <div className="ds-grid">
          <div className="ds-panel">
            <span className="eyebrow">Row items</span>
            <ul className="rows">
              {units.slice(0, 3).map((u, i) => (
                <li key={u.id}>
                  <a className="row-item" href="#units">
                    <span className="icon-tile">{emoji}</span>
                    <span className="body"><span className="title">{t(u.title, 'en')}</span><span className="meta">{u.id} · {unitCriteria(u.id).length} criteria</span></span>
                    <span className="trail">
                      <span className={`pill pill-${['covered', 'weak', 'missing'][i]}`}>{['Covered', 'Weak', 'Missing'][i]}</span>
                      <Icon name="chevron-right" size={20} />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="ds-panel stack">
            <span className="eyebrow">Pills</span>
            <div className="cluster">
              {['covered', 'weak', 'missing', 'approved', 'rejected', 'pending', 'submitted'].map((s) => (
                <span key={s} className={`pill pill-${s}`}>{s[0].toUpperCase() + s.slice(1)}</span>
              ))}
            </div>
            <span className="eyebrow">Settings rows</span>
            <div>
              <div className="setting"><Icon name="clock" /><span className="label">Clip length</span><button className="value-pill">About 45 s <Icon name="chevron-right" size={18} /></button></div>
              <div className="setting"><Icon name="globe" /><span className="label">Language</span><button className="value-pill">සිංහල <Icon name="chevron-right" size={18} /></button></div>
            </div>
            <span className="eyebrow">Score chip</span>
            <div><span className="chip-score"><span><Icon name="sparkle" size={16} /> 12 / 40</span>Unit 1 <Icon name="chevron-right" size={18} /></span></div>
          </div>
        </div>
      </Section>

      <Section title="Progress and messages">
        <div className="ds-grid">
          <div className="ds-panel stack">
            <span className="eyebrow">Coverage meter</span>
            <div className="meter" role="img" aria-label="45% covered, 15% weak">
              <div className="meter-covered" style={{ width: '45%' }} />
              <div className="meter-weak" style={{ width: '15%' }} />
            </div>
            <div className="meter-legend">
              <span><i style={{ background: 'var(--brand)' }} />18 covered</span>
              <span><i style={{ background: 'var(--amber-500)' }} />6 weak</span>
              <span><i style={{ background: 'var(--gray-200)' }} />16 missing</span>
            </div>
            <span className="eyebrow">Steps</span>
            <div className="steps"><i className="done" /><i className="done" /><i className="now" /><i /><i /></div>
          </div>
          <div className="ds-panel" style={{ display: 'flex', gap: 'var(--space-5)', alignItems: 'center' }}>
            <div className="ring" style={{ '--p': 64 }}><div><b>64%</b><span className="xsmall muted">covered</span></div></div>
            <div className="stack-sm"><h4>Ring</h4><p className="small muted">Set <code>--p</code> inline. Use one per screen, for the overall number.</p></div>
          </div>
          <div className="ds-panel stack-sm">
            <div className="banner"><Icon name="info" /><div className="body"><strong>Say the code out loud</strong><span className="small">It proves the clip was filmed now.</span></div></div>
            <div className="banner warning"><Icon name="retake" /><div className="body"><strong>Re-take requested</strong><span className="small">The assessor could not see the knife grip.</span></div></div>
            <div className="banner danger"><Icon name="alert" /><div className="body"><strong>Uploaded: not verified</strong></div></div>
            <div className="banner success"><Icon name="shield" /><div className="body"><strong>Recorded in the app</strong><span className="small">Unchanged since recorded in the app.</span></div></div>
          </div>
        </div>
      </Section>

      <Section title="Worker screens (phone)" lead="Target layouts for the revamp. White canvas, grey tiles, a blue hero only on Home, the main action always within thumb reach.">
        <div className="ds-phones">
          <Phone caption="Sign in">
            <div className="glow" style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: '0 var(--gutter) var(--space-8)' }}>
              <div className="ds-statusbar" />
              <div className="stack" style={{ marginTop: 'var(--space-12)' }}>
                <span className="icon-tile brand" style={{ width: 56, height: 56, borderRadius: 18 }}><Icon name="shield" size={28} /></span>
                <h1 style={{ fontSize: 'var(--text-3xl)' }}>Your skill,<br />on record.</h1>
                <p className="lead">Film your work. Build your NVQ evidence portfolio.</p>
                <p className="muted" lang="si">ඔබේ වැඩ පෙන්වන්න</p>
                <p className="muted" lang="ta">உங்கள் வேலையைக் காட்டுங்கள்</p>
              </div>
              <div className="stack-sm" style={{ marginTop: 'auto' }}>
                <button className="btn dark lg block">Continue with Google</button>
                <p className="xsmall muted" style={{ textAlign: 'center' }}>Pre-assessment only. The NVQ assessor makes the decision.</p>
              </div>
            </div>
          </Phone>

          <Phone caption="Home">
            <div className="hero" style={{ paddingTop: 58 }}>
              <div className="spread">
                <span className="small" style={{ fontWeight: 700 }}>{emoji} {t(checklist.trade.name, 'en')} · NVQ {checklist.trade.nvq_level}</span>
                <button className="icon-btn" aria-label="Profile" style={{ background: 'rgba(255,255,255,.18)', color: '#fff' }}><Icon name="user" size={20} /></button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', marginTop: 'var(--space-5)' }}>
                <div className="ring" style={{ '--p': 45, '--size': '96px', '--thick': '9px' }}>
                  <div><b style={{ fontSize: 'var(--text-xl)' }}>45%</b></div>
                </div>
                <div><h2 style={{ fontSize: 'var(--text-xl)' }}>18 of 40 shown</h2><p className="muted small">6 more to check again</p></div>
              </div>
            </div>
            <div className="sheet-over stack">
              <a className="action-tile" href="#film" style={{ minHeight: 0, padding: 'var(--space-6)' }}>
                <span className="fab" style={{ width: 64, height: 64, borderRadius: 22 }}><Icon name="video" size={30} /></span>
                <span className="eyebrow">Next clip · about {next?.seconds || 45} s</span>
                <span className="title" style={{ fontSize: 'var(--text-lg)' }}>{instr.show}</span>
              </a>
              <div>
                <p className="section-title" style={{ marginTop: 0 }}>Units</p>
                <ul className="rows">
                  {units.slice(0, 3).map((u, i) => (
                    <li key={u.id}>
                      <a className="row-item" href="#unit">
                        <span className="icon-tile sm">{['✅', '🟡', '⚪'][i]}</span>
                        <span className="body"><span className="title small">{t(u.title, 'en')}</span><span className="meta">{[4, 2, 0][i]} of {unitCriteria(u.id).length}</span></span>
                        <Icon name="chevron-right" size={20} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="tabbar-dock">
              <nav className="tabbar static" aria-label="Main">
                {[['home', 'Home', 'home'], ['film', 'Film', 'video'], ['portfolio', 'Portfolio', 'doc']].map(([k, label, icon]) => (
                  <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}><Icon name={icon} size={22} />{label}</button>
                ))}
              </nav>
            </div>
          </Phone>

          <Phone caption="Record">
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#3a3f47,#15181d)', display: 'flex', flexDirection: 'column' }}>
              <div className="ds-statusbar" />
              <div className="spread" style={{ padding: '0 var(--space-4)' }}>
                <button className="icon-btn" aria-label="Close" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Icon name="close" /></button>
                <span className="rec-badge">0:24 / 2:00</span>
                <button className="icon-btn" aria-label="Flip camera" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Icon name="flip" /></button>
              </div>
              <div style={{ display: 'grid', placeItems: 'center', marginTop: 'var(--space-6)' }}>
                <div className="spoken-code"><small>Say this code</small><strong>4827</strong></div>
              </div>
              <div style={{ marginTop: 'auto', padding: 'var(--space-5) var(--space-4) var(--space-8)', background: 'linear-gradient(0deg, rgba(0,0,0,.6), transparent)' }}>
                <p style={{ color: '#fff', fontWeight: 700, textAlign: 'center', marginBottom: 'var(--space-5)' }}>{instr.show}</p>
                <div style={{ display: 'grid', placeItems: 'center' }}><button className="shutter recording" aria-label="Stop recording" /></div>
              </div>
            </div>
          </Phone>
        </div>
      </Section>

      <Section title="Assessor desk (PC)" lead="Add .desk to the page root: 15px text, 38px controls, grey canvas with white cards. Candidate queue on the left, video beside criteria, keyboard shortcuts shown inline.">
        <div className="ds-desk desk">
          <div className="shell">
            <aside className="sidebar">
              <div className="brandmark"><img className="brand-logo" src="/logo.png" alt="bluetick" width={118} height={26} /></div>
              <label className="field"><span className="sr-only">Search candidates</span><input className="input" placeholder="Search candidates" /></label>
              <div className="segmented sm" role="group" aria-label="Filter"><button aria-pressed="true">Pending</button><button>All</button></div>
              <nav className="stack-sm" aria-label="Candidates">
                {[['Nimal Perera', '8 to review', 'true'], ['Kumar Selvam', '3 to review'], ['Ayesha Fernando', 'All reviewed']].map(([n, m, cur]) => (
                  <button key={n} className="nav-item" aria-current={cur}>
                    <span className="icon-tile sm soft">{n[0]}</span>
                    <span className="grow"><span className="title" style={{ display: 'block', fontWeight: 700 }}>{n}</span><span className="meta">{m}</span></span>
                  </button>
                ))}
              </nav>
            </aside>
            <main className="main">
              <div className="main-inner stack">
                <div className="spread">
                  <div><p className="eyebrow">Candidate</p><h2>Nimal Perera</h2></div>
                  <div className="cluster"><button className="btn secondary"><Icon name="download" size={18} />Portfolio PDF</button></div>
                </div>
                <div className="stats">
                  <div className="stat"><div className="label">To review</div><div className="value">8</div></div>
                  <div className="stat"><div className="label">Approved</div><div className="value">14</div></div>
                  <div className="stat"><div className="label">Sent back</div><div className="value">2</div></div>
                  <div className="stat"><div className="label">Experience</div><div className="value">6 yrs</div></div>
                </div>
                <div className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 'var(--space-5)' }}>
                  <div className="stack-sm">
                    <div className="ds-video"><Icon name="play" size={40} /></div>
                    <div className="banner success"><Icon name="shield" size={20} /><div className="body small"><strong>Recorded in the app</strong><span>Code 4827 heard · Colombo area · unchanged since recorded in the app</span></div></div>
                  </div>
                  <div className="stack-sm">
                    <div className="spread"><span className="eyebrow">{next?.id || '1.1'}</span><span className="pill pill-pending">Pending</span></div>
                    <h4>{next?.text || 'Criterion text'}</h4>
                    <p className="small"><button className="timestamp"><Icon name="play" size={12} />00:12–00:40</button> <span className="pill pill-covered no-dot">strong 92%</span></p>
                    <p className="small muted">The worker shows the full task and explains why.</p>
                    <div className="cluster" style={{ marginTop: 'auto' }}>
                      <button className="btn success"><Icon name="check" size={18} />Approve <span className="kbd">A</span></button>
                      <button className="btn secondary">Reject… <span className="kbd">R</span></button>
                      <span className="xsmall muted"><span className="kbd">J</span> <span className="kbd">K</span> next / previous</span>
                    </div>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Unit</th><th>Title</th><th className="num">Approved</th><th>Status</th></tr></thead>
                    <tbody>
                      {units.map((u, i) => (
                        <tr key={u.id}><td>{u.id}</td><td>{t(u.title, 'en')}</td><td className="num">{[4, 2, 0, 1][i]}/{unitCriteria(u.id).length}</td><td><span className={`pill pill-${['approved', 'pending', 'missing', 'rejected'][i]}`}>{['Ready', 'In review', 'No clips', 'Sent back'][i]}</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </main>
          </div>
        </div>
      </Section>

      <Section title="Motion" lead="Fast and quiet. Press 120ms, small UI 180ms, sheets 400ms. Custom ease-out for anything entering. One entrance per screen. No animation on keyboard actions on the desk. Reduced motion keeps short fades and removes movement.">
        <div className="ds-panel">
          <table className="table">
            <tbody>
              <tr><td><code>--ease-out</code></td><td>cubic-bezier(0.23, 1, 0.32, 1)</td><td className="muted">enter, press, most UI</td></tr>
              <tr><td><code>--ease-in-out</code></td><td>cubic-bezier(0.77, 0, 0.175, 1)</td><td className="muted">things moving on screen</td></tr>
              <tr><td><code>--ease-drawer</code></td><td>cubic-bezier(0.32, 0.72, 0, 1)</td><td className="muted">bottom sheets</td></tr>
              <tr><td><code>--dur-press / fast / base / sheet</code></td><td>120 / 180 / 240 / 400 ms</td><td className="muted">never above 400ms</td></tr>
              <tr><td><code>.cascade</code></td><td>children rise 8px, 360ms, in by ~200ms</td><td className="muted">a worker screen's content column, once</td></tr>
              <tr><td><code>.group-panel</code>, <code>.banner[role=alert]</code></td><td>drop or rise 4–8px, 240ms</td><td className="muted">things that appear after a tap</td></tr>
              <tr><td><code>.arc-gauge</code></td><td>shown ticks fill left to right, ~600ms</td><td className="muted">Home, on load only</td></tr>
            </tbody>
          </table>
        </div>
        <div className="ds-panel" style={{ marginTop: 'var(--space-4)' }}>
          <button type="button" className="btn secondary sm" onClick={() => setReplay((n) => n + 1)}>Replay entrance</button>
          <div key={replay} className="cascade stack-sm" style={{ marginTop: 'var(--space-4)' }}>
            {['Gauge', 'Next clip', 'Tiles', 'Units', 'Clips'].map((x) => (
              <div key={x} className="tile">{x}</div>
            ))}
          </div>
        </div>
      </Section>
      <div style={{ height: 'var(--space-16)' }} />
    </div>
  )
}
