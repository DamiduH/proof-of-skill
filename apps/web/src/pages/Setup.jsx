import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { birthDateFromNic, DISTRICT_NAMES, DISTRICTS, WORK_TYPES } from '@pos/shared'
import { apiEnabled } from '../lib/api'
import { signOut, useAuth } from '../lib/auth'
import { saveProfile } from '../lib/clips'
import { checklistFor, TRADES } from '../lib/checklist'
import { saveLanguage, usePageLanguage } from '../lib/language'
import { getApplication, saveApplication } from '../lib/rpl'
import { errorText, rplText } from '../lib/rplText'
import Icon from '../components/Icon'
import LoadFailed from '../components/LoadFailed'
import LoadingScreen from '../components/LoadingScreen'
import PainStack from '../components/PainStack'
import TradeSelect from '../components/TradeSelect'

const LANGUAGES = [
  ['si', 'සිංහල', 'Sinhala'],
  ['ta', 'தமிழ்', 'Tamil'],
  ['en', 'English', 'English'],
]

const MAX_YEARS = 60

// What trade workers told us, and how bluetick answers each one. Desktop panel only, and in English:
// these are people's own words, so they are not translated.
const PAINS = [
  { quote: 'The unit names are in English and I don’t know what half of them mean.', who: 'Trade worker', fix: 'That’s why bluetick works in Sinhala and Tamil.' },
  { quote: 'Every day I’m at the centre is a day I’m not earning.', who: 'Trade worker', fix: 'So you film at work, on your own phone, without taking days off.' },
  { quote: 'I’ve wired half the houses in this village. But on paper I don’t exist.', who: 'Sunil, 45, self-employed', fix: 'Your clips become evidence an NVQ assessor can check.' },
  { quote: 'This is the first time I’m hearing about RPL.', who: 'Returnee from Kurunegala, 10+ years in Dubai', fix: 'bluetick shows every task the NVQ asks for, one clip at a time.' },
  { quote: 'If I knew about RPL, I could have got a certificate with my experience.', who: 'Returned construction worker', fix: 'Your years of work count. bluetick turns them into a portfolio.' },
]

const HELD = [0, 2, 3]

// Join: 1) the work, 2) the person. The server then works out "Your route" (pages/YourRoute.jsx).
// Personal details go to the API only. Without the API (browser-only mode) there is no safe place
// for them, so step 2 is left out.
// `language`: the one the worker read the consent text in, before they have a profile.
// `preview` (dev-only /preview/setup): validation runs, nothing is saved.
export default function Setup({ profile = null, language: agreedIn, onSaved, preview = false }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const askDetails = apiEnabled || Boolean(preview)
  const [loading, setLoading] = useState(askDetails && !preview && Boolean(profile))
  const [language, setLanguage] = useState(profile?.language || agreedIn || 'si')
  const [trade, setTrade] = useState(profile?.trade || TRADES[0].id)
  const [years, setYears] = useState(profile?.yearsExperience ? String(profile.yearsExperience) : '')
  const [workType, setWorkType] = useState('')
  const [heldLevel, setHeldLevel] = useState(0)
  const [person, setPerson] = useState({ fullName: profile?.name || user?.displayName || '', nic: '', birthDate: '', address: '', district: '' })
  // The step lives in the browser's history, so the phone's back button goes from step 2 to step 1.
  // After a reload nothing typed is left, so a new worker starts at step 1 again.
  const asked = location.state?.step || preview?.step || 1
  const step = preview || (years.trim() && workType) ? asked : 1
  const from = location.state?.from // the profile page, when the worker came from there
  const goToStep = (n) => nav(location.pathname, { state: { step: n, from } })
  const checklist = checklistFor(trade)
  const x = rplText(language) // follows the language buttons straight away
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null) // what went wrong on the server
  const [bad, setBad] = useState('') // the field to correct
  const [notLoaded, setNotLoaded] = useState(false)
  const yearsRef = useRef(null)
  const errorRef = useRef(null)
  usePageLanguage(language)

  useEffect(() => { window.scrollTo(0, 0) }, [step])
  // A server error shows at the end of the form, which can be off screen.
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: 'center' }) }, [error])

  // Coming back to change something: start from what was saved.
  function load() {
    setNotLoaded(false)
    setLoading(true)
    getApplication()
      .then((a) => {
        if (!a) return
        setLanguage(a.language)
        setTrade(a.trade)
        setYears(String(a.yearsExperience))
        setWorkType(a.workType)
        setHeldLevel(a.heldLevel)
        setPerson({ fullName: a.fullName, nic: a.nic, birthDate: a.birthDate, address: a.address, district: a.district })
      })
      .catch(() => setNotLoaded(true))
      .finally(() => setLoading(false))
  }
  useEffect(() => { if (loading) load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <LoadingScreen />
  // An empty form here would overwrite what the worker saved before.
  if (notLoaded) return <LoadFailed lang={language} onRetry={load} onLeave={() => nav(from || '/')} />

  const yearsNum = Number(years) || 0
  const badYears = bad === 'years' || bad === 'yearsRange'

  function clearError() {
    setError(null)
    setBad('')
  }
  function fail(field) {
    setBad(field)
    const input = field.startsWith('years') ? yearsRef.current : document.getElementById(field)
    input?.focus({ preventScroll: true })
    input?.scrollIntoView({ block: 'center' })
  }

  function bump(delta) {
    const next = Math.min(MAX_YEARS, Math.max(0, Math.floor(yearsNum) + delta))
    setYears(String(next))
    clearError()
  }

  function setField(name, value) {
    clearError()
    // The NIC number already holds the birth date, so fill it in; the worker can still change it.
    const born = name === 'nic' ? birthDateFromNic(value) : null
    setPerson((p) => ({ ...p, [name]: value, ...(born ? { birthDate: born } : {}) }))
  }

  function next(e) {
    e.preventDefault()
    if (step === 1) {
      if (!years.trim()) return fail('years')
      if (!(yearsNum >= 0 && yearsNum <= MAX_YEARS)) return fail('yearsRange')
      if (askDetails && !workType) return fail('work')
      if (!askDetails) return save()
      clearError()
      goToStep(2)
      return
    }
    if (person.fullName.trim().length < 2) return fail('fullName')
    if (!birthDateFromNic(person.nic)) return fail('nic')
    if (!person.birthDate) return fail('birthDate')
    if (person.address.trim().length < 5) return fail('address')
    if (!person.district) return fail('district')
    save()
  }

  async function save() {
    if (preview) return
    setSaving(true)
    clearError()
    try {
      if (askDetails) {
        await saveApplication({
          language, trade, workType, heldLevel, ...person,
          yearsExperience: yearsNum,
          startYear: new Date().getFullYear() - Math.round(yearsNum),
        })
      }
      const saved = await saveProfile(user.uid, {
        name: askDetails ? person.fullName.trim() : user.displayName || '',
        trade: checklist.trade.id,
        level: checklist.trade.nvq_level,
        language,
        yearsExperience: yearsNum,
      })
      onSaved?.(saved)
      nav(from || (askDetails ? '/route' : '/'), { replace: true })
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  function back() {
    if (step === 2) {
      clearError()
      if (location.state?.step === 2) nav(-1)
      else goToStep(1)
      return
    }
    if (profile) return nav(from || '/')
    // Back to Sign in: nothing is saved yet, so signing out is the way back
    // (e.g. the worker picked the wrong Google account).
    nav('/', { replace: true })
    signOut()
  }

  function chooseLanguage(code) {
    setLanguage(code)
    if (!profile && !preview) saveLanguage(code)
  }

  /** What to correct, right under the field it is about. */
  const correct = (...fields) => fields.includes(bad) && <p id={`${bad}-error`} className="error" role="alert">{x.setup.bad[bad]}</p>

  const field = (name, label, props, hint) => (
    <div className="field">
      <label className="section-label" htmlFor={name}>{label}</label>
      <input id={name} className="input" value={person[name]} aria-invalid={bad === name} aria-describedby={bad === name ? `${name}-error` : hint ? `${name}-hint` : undefined} onChange={(e) => setField(name, e.target.value)} {...props} />
      {correct(name)}
      {hint && <span id={`${name}-hint`} className="hint">{hint}</span>}
    </div>
  )

  return (
    <div className="wash setup-split">
      {/* Desktop only (hidden on phones by CSS): what happens after this form. */}
      <aside className="setup-aside">
        <h2 lang={language}>{x.setup.stepsTitle}</h2>
        <ol className="setup-steps" lang={language}>
          {x.setup.steps.map(([title, text], i) => (
            <li key={title} className={i === 0 ? 'is-current' : undefined}><b>{title}</b><span>{text}</span></li>
          ))}
        </ol>
        <PainStack items={PAINS} />
      </aside>
      <main className="page form-page" lang={language}>
        <form className="cascade" onSubmit={next} noValidate key={step}>
          <div className="topnav">
            <button type="button" className="icon-btn" onClick={back} aria-label={x.back}>
              <Icon name="chevron-left" />
            </button>
            {askDetails && <span className="rec-code">{x.setup.stepOf(step)}</span>}
          </div>

          <header style={{ marginTop: 'var(--space-8)' }}>
            <h1 className="page-title">{x.setup.title[step - 1]}</h1>
            <p className="page-lead">{x.setup.lead[step - 1]}</p>
          </header>

          <div className="stack-lg" style={{ marginTop: 'var(--space-10)' }}>
            {step === 1 && <>
            <section>
              <span className="section-label" id="lang-label">{x.setup.language}</span>
              <div className="choices" role="group" aria-labelledby="lang-label">
                {LANGUAGES.map(([code, native, english]) => (
                  <button key={code} type="button" className="choice" aria-pressed={language === code} onClick={() => chooseLanguage(code)}>
                    <span className="native" lang={code}>{native}</span>
                    {code !== 'en' && <span className="en">{english}</span>}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <span className="section-label" id="trade-label">{x.setup.trade}</span>
              <TradeSelect id="trade" labelId="trade-label" trades={TRADES} value={trade} onChange={setTrade} language={language} />
            </section>

            <section>
              <label className="section-label" htmlFor="years">{x.setup.years}</label>
              <div className="stepper" aria-invalid={badYears}>
                <button type="button" onClick={() => bump(-1)} disabled={yearsNum <= 0} aria-label={x.setup.yearLess}>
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
                    aria-invalid={badYears}
                    aria-describedby={badYears ? `${bad}-error` : askDetails ? undefined : 'years-hint'}
                    onChange={(e) => { setYears(e.target.value); clearError() }}
                    required
                  />
                  <span className="unit" aria-hidden="true">{x.setup.yearUnit(yearsNum)}</span>
                </div>
                <button type="button" onClick={() => bump(1)} disabled={yearsNum >= MAX_YEARS} aria-label={x.setup.yearMore}>
                  <Icon name="plus" size={26} />
                </button>
              </div>
              {correct('years', 'yearsRange')}
              {!askDetails && (
                <p id="years-hint" className="form-hint">{x.setup.yearsHint}</p>
              )}
            </section>

            {askDetails && <>
              <section>
                <span className="section-label" id="work-label">{x.setup.workNow}</span>
                <div className="rows" role="group" aria-labelledby="work-label" aria-describedby={bad === 'work' ? 'work-error' : undefined} id="work" tabIndex={-1}>
                  {WORK_TYPES.map((id) => (
                    <button key={id} type="button" className="row-item choice-row" aria-pressed={workType === id} onClick={() => { setWorkType(id); clearError() }}>
                      <span className="body">
                        <span className="title">{x.setup.work[id][0]}</span>
                        {x.setup.work[id][1] && <span className="meta">{x.setup.work[id][1]}</span>}
                      </span>
                      <span className="tick" aria-hidden="true">{workType === id && <Icon name="check" size={18} />}</span>
                    </button>
                  ))}
                </div>
                {correct('work')}
              </section>

              <section>
                <span className="section-label" id="held-label">{x.setup.held}</span>
                <div className="choices" role="group" aria-labelledby="held-label">
                  {HELD.map((level) => (
                    <button key={level} type="button" className="choice" aria-pressed={heldLevel === level} onClick={() => setHeldLevel(level)}>
                      <span className="native">{level ? x.setup.level(level) : x.setup.none}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>}
            </>}

            {step === 2 && (
              <section>
                {field('fullName', x.setup.fullName, { autoComplete: 'name', maxLength: 120 })}
                {field('nic', x.setup.nic, { autoComplete: 'off', autoCapitalize: 'characters', maxLength: 14 })}
                {field('birthDate', x.setup.birthDate, { type: 'date' }, birthDateFromNic(person.nic) ? x.setup.birthDateHint : undefined)}
                {field('address', x.setup.address, { autoComplete: 'street-address', maxLength: 300 })}
                <div className="field">
                  <label className="section-label" htmlFor="district">{x.setup.district}</label>
                  <select id="district" className="select" value={person.district} aria-invalid={bad === 'district'} aria-describedby={bad === 'district' ? 'district-error' : undefined} onChange={(e) => setField('district', e.target.value)}>
                    <option value="" disabled>{x.setup.choose}</option>
                    {DISTRICTS.map((d) => <option key={d} value={d}>{DISTRICT_NAMES[d][language] || d}</option>)}
                  </select>
                  {correct('district')}
                </div>
                <div className="rec-proof">
                  <span className="ic"><Icon name="shield" size={18} /></span>
                  <span><b>{x.keptPrivate}</b> {x.setup.privacy}</span>
                </div>
              </section>
            )}

            {error && (
              <div ref={errorRef} className="banner danger" role="alert">
                <Icon name="alert" size={20} />
                <div className="body small">{errorText(error, language)}</div>
              </div>
            )}
          </div>

          <div className="sticky-cta">
            <button className="btn dark block cta" disabled={saving}>
              {saving && <span className="spinner" aria-hidden="true" />}
              {saving ? x.setup.saving : !askDetails ? x.setup.saveTasks : step === 1 ? x.setup.next : x.setup.showRoute}
              {!saving && <Icon name="chevron-right" size={22} />}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}
