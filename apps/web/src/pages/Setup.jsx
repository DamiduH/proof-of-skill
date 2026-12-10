import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOut, useAuth } from '../lib/auth'
import { saveProfile } from '../lib/clips'
import { checklistFor, t, TRADES } from '../lib/checklist'
import Icon from '../components/Icon'
import TradeMark from '../components/TradeMark'
import PainStack from '../components/PainStack'

const LANGUAGES = [
  ['si', 'සිංහල', 'Sinhala'],
  ['ta', 'தமிழ்', 'Tamil'],
  ['en', 'English', 'English'],
]

const MAX_YEARS = 60

// What trade workers told us, and how bluetick answers each one. Desktop panel only.
const PAINS = [
  { quote: 'The unit names are in English and I don’t know what half of them mean.', who: 'Trade worker', fix: 'That’s why bluetick works in Sinhala and Tamil.' },
  { quote: 'Every day I’m at the centre is a day I’m not earning.', who: 'Trade worker', fix: 'So you film at work, on your own phone, without taking days off.' },
  { quote: 'I’ve wired half the houses in this village. But on paper I don’t exist.', who: 'Sunil, 45, self-employed', fix: 'Your clips become evidence an NVQ assessor can check.' },
  { quote: 'This is the first time I’m hearing about RPL.', who: 'Returnee from Kurunegala, 10+ years in Dubai', fix: 'bluetick shows every task the NVQ asks for, one clip at a time.' },
  { quote: 'If I knew about RPL, I could have got a certificate with my experience.', who: 'Returned construction worker', fix: 'Your years of work count. bluetick turns them into a portfolio.' },
]

// Step 0. The worker picks a trade (Cook or Electrician, NVQ L4); employer letter is captured but the Gemini
// eligibility check is TODO (Antigravity): photo -> Gemini -> {employer, role, years, eligible}.
// `preview` (dev-only /preview/setup): validation runs, nothing is saved.
export default function Setup({ onSaved, preview = false }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const [language, setLanguage] = useState('si')
  const [trade, setTrade] = useState(TRADES[0].id)
  const checklist = checklistFor(trade)
  const role = t(checklist.trade.name, 'en').split(' (')[0].toLowerCase()
  const aRole = `${/^[aeiou]/.test(role) ? 'an' : 'a'} ${role}`
  const [years, setYears] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const yearsRef = useRef(null)

  const yearsNum = Number(years) || 0
  const yearsMissing = Boolean(error) && !years.trim()

  function bump(delta) {
    const next = Math.min(MAX_YEARS, Math.max(0, Math.floor(yearsNum) + delta))
    setYears(String(next))
    if (error) setError('')
  }

  async function save(e) {
    e.preventDefault()
    if (!years.trim()) {
      setError(`Enter how many years you have worked as ${aRole}.`)
      yearsRef.current?.focus()
      return
    }
    if (preview) return
    setSaving(true)
    setError('')
    try {
      const profile = await saveProfile(user.uid, {
        name: user.displayName || '',
        trade: checklist.trade.id,
        level: checklist.trade.nvq_level,
        language,
        yearsExperience: yearsNum,
        eligibility: { status: 'unchecked', method: 'employer-letter' },
      })
      onSaved?.(profile)
      nav('/')
    } catch (err) {
      setError(err.message || String(err))
      setSaving(false)
    }
  }

  return (
    <div className="wash setup-split">
      {/* Desktop only (hidden on phones by CSS): what happens after this form. */}
      <aside className="setup-aside">
        <h2>Your NVQ evidence in three steps</h2>
        <ol className="setup-steps">
          <li className="is-current"><b>Tell us about your work</b><span>Language, trade and years. About a minute.</span></li>
          <li><b>Film each task</b><span>Short clips on your phone, checked against the NVQ list.</span></li>
          <li><b>Share with your assessor</b><span>Your portfolio goes to the NVQ assessor, who makes the decision.</span></li>
        </ol>
        <PainStack items={PAINS} />
      </aside>
      <main className="page form-page">
        <form className="cascade" onSubmit={save} noValidate>
          <div className="topnav">
            {/* Back to Sign in: nothing is saved yet, so signing out is the way back
                (e.g. the worker picked the wrong Google account). */}
            <button
              type="button"
              className="icon-btn"
              onClick={() => { nav('/', { replace: true }); signOut() }}
              aria-label="Back to sign in"
            >
              <Icon name="chevron-left" />
            </button>
          </div>

          <header style={{ marginTop: 'var(--space-8)' }}>
            <h1 className="page-title">
              About <span className="accent">your work</span>
            </h1>
            <p className="page-lead">This takes a minute. You can film your first clip right after.</p>
          </header>

          <div className="stack-lg" style={{ marginTop: 'var(--space-10)' }}>
            <section>
              <span className="section-label" id="lang-label">Language</span>
              <div className="choices" role="group" aria-labelledby="lang-label">
                {LANGUAGES.map(([code, native, english]) => (
                  <button key={code} type="button" className="choice" aria-pressed={language === code} onClick={() => setLanguage(code)}>
                    <span className="native" lang={code}>{native}</span>
                    {code !== 'en' && <span className="en">{english}</span>}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <label className="section-label" htmlFor="trade">Your trade</label>
              {/* A native select (easy on cheap Androids) laid over a card that shows the chosen trade. */}
              <div className="trade-card trade-select">
                <TradeMark trade={trade} />
                <span className="grow" aria-hidden="true">
                  <span className="name" lang={language}>{t(checklist.trade.name, language)}</span>
                  <span className="meta">NVQ Level {checklist.trade.nvq_level}</span>
                </span>
                <Icon name="chevron-down" size={22} />
                <select id="trade" name="trade" value={trade} onChange={(e) => setTrade(e.target.value)}>
                  {TRADES.map((tr) => (
                    <option key={tr.id} value={tr.id} lang={language}>{`${t(tr.name, language)} · NVQ ${tr.nvq_level}`}</option>
                  ))}
                </select>
              </div>
            </section>


            <section>
              <label className="section-label" htmlFor="years">Years as {aRole}</label>
              <div className="stepper" aria-invalid={yearsMissing}>
                <button type="button" onClick={() => bump(-1)} disabled={yearsNum <= 0} aria-label="One year less">
                  <Icon name="minus" size={26} />
                </button>
                <div className="value">
                  <input
                    id="years"
                    ref={yearsRef}
                    name="yearsExperience"
                    type="number"
                    inputMode="decimal"
                    autoComplete="off"
                    min="0"
                    max={MAX_YEARS}
                    step="0.5"
                    placeholder="0"
                    value={years}
                    aria-invalid={yearsMissing}
                    aria-describedby="years-hint"
                    onChange={(e) => { setYears(e.target.value); if (error) setError('') }}
                    required
                  />
                  <span className="unit" aria-hidden="true">{yearsNum === 1 ? 'year' : 'years'}</span>
                </div>
                <button type="button" onClick={() => bump(1)} disabled={yearsNum >= MAX_YEARS} aria-label="One year more">
                  <Icon name="plus" size={26} />
                </button>
              </div>
              <p id="years-hint" className="form-hint">
                For Level 4 you must be working as {aRole} now, with 4 years of direct experience (or 2 years after Level 2 or 3).
              </p>
            </section>

            <section>
              <span className="section-label">Employer letter</span>
              <div className="row-item is-disabled">
                <span className="icon-tile neutral"><Icon name="camera" /></span>
                <span className="body">
                  <span className="title">Photograph your letter</span>
                  <span className="meta">A letter from your employer. You can skip this for now.</span>
                </span>
                <span className="pill pill-neutral no-dot">Soon</span>
              </div>
            </section>

            {error && (
              <div className="banner danger" role="alert" aria-live="polite">
                <Icon name="alert" size={20} />
                <div className="body small">{error}</div>
              </div>
            )}
          </div>

          <div className="sticky-cta">
            <button className="btn dark block cta" disabled={saving}>
              {saving && <span className="spinner" aria-hidden="true" />}
              {saving ? 'Saving…' : 'Save and see my tasks'}
              {!saving && <Icon name="chevron-right" size={22} />}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}
