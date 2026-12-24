import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { birthDateFromNic, DISTRICTS, WORK_TYPES } from '@pos/shared'
import { apiEnabled } from '../lib/api'
import { signOut, useAuth } from '../lib/auth'
import { saveProfile } from '../lib/clips'
import { checklistFor, t, TRADES } from '../lib/checklist'
import { getApplication, saveApplication } from '../lib/rpl'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'
import PainStack from '../components/PainStack'
import TradeSelect from '../components/TradeSelect'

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

const WORK_LABELS = {
  'own-account': ['I work for myself', 'No registered business'],
  'business-owner': ['I own a registered business', null],
  contract: ['Contract or temporary work', null],
  employee: ['I have a permanent job', null],
  returned: ['I came back from work abroad', null],
}
const HELD = [[0, 'None'], [2, 'Level 2'], [3, 'Level 3']]

// Join: 1) the work, 2) the person. The server then works out "Your route" (pages/YourRoute.jsx).
// Personal details go to the API only. Without the API (browser-only mode) there is no safe place
// for them, so step 2 is left out.
// `preview` (dev-only /preview/setup): validation runs, nothing is saved.
export default function Setup({ profile = null, onSaved, preview = false }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const askDetails = apiEnabled || Boolean(preview)
  const [loading, setLoading] = useState(askDetails && !preview && Boolean(profile))
  const [step, setStep] = useState(preview?.step || 1)
  const [language, setLanguage] = useState(profile?.language || 'si')
  const [trade, setTrade] = useState(profile?.trade || TRADES[0].id)
  const [years, setYears] = useState(profile?.yearsExperience ? String(profile.yearsExperience) : '')
  const [workType, setWorkType] = useState('')
  const [heldLevel, setHeldLevel] = useState(0)
  const [person, setPerson] = useState({ fullName: profile?.name || user?.displayName || '', nic: '', birthDate: '', address: '', district: '' })
  const checklist = checklistFor(trade)
  const role = t(checklist.trade.name, 'en').split(' (')[0].toLowerCase()
  const aRole = `${/^[aeiou]/.test(role) ? 'an' : 'a'} ${role}`
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [bad, setBad] = useState('') // the field the error is about
  const yearsRef = useRef(null)

  // Coming back to change something: start from what was saved.
  useEffect(() => {
    if (!loading) return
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
      .catch(() => setError('We could not load your saved details. You can fill them in again.'))
      .finally(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <LoadingScreen />

  const yearsNum = Number(years) || 0
  const yearsMissing = bad === 'years'

  function clearError() {
    setError('')
    setBad('')
  }
  function fail(field, message) {
    setBad(field)
    setError(message)
    if (field === 'years') yearsRef.current?.focus()
    else document.getElementById(field)?.focus()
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
      if (!years.trim()) return fail('years', `Enter how many years you have worked as ${aRole}.`)
      if (askDetails && !workType) return fail('work-type', 'Choose how you work now.')
      if (!askDetails) return save()
      clearError()
      setStep(2)
      window.scrollTo(0, 0)
      return
    }
    if (person.fullName.trim().length < 2) return fail('fullName', 'Enter your full name, as on your NIC.')
    if (!birthDateFromNic(person.nic)) return fail('nic', 'Check your NIC number. It has 12 digits, or 9 digits and a V or X.')
    if (!person.birthDate) return fail('birthDate', 'Enter your date of birth.')
    if (person.address.trim().length < 5) return fail('address', 'Enter your home address.')
    if (!person.district) return fail('district', 'Choose your district.')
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
      nav(askDetails ? '/route' : '/')
    } catch (err) {
      setError(err.message || String(err))
      setSaving(false)
    }
  }

  function back() {
    if (step === 2) {
      clearError()
      setStep(1)
      return
    }
    if (profile) return nav('/')
    // Back to Sign in: nothing is saved yet, so signing out is the way back
    // (e.g. the worker picked the wrong Google account).
    nav('/', { replace: true })
    signOut()
  }

  const field = (name, label, props, hint) => (
    <div className="field">
      <label className="section-label" htmlFor={name}>{label}</label>
      <input id={name} className="input" value={person[name]} aria-invalid={bad === name} aria-describedby={hint ? `${name}-hint` : undefined} onChange={(e) => setField(name, e.target.value)} {...props} />
      {hint && <span id={`${name}-hint`} className="hint">{hint}</span>}
    </div>
  )

  return (
    <div className="wash setup-split">
      {/* Desktop only (hidden on phones by CSS): what happens after this form. */}
      <aside className="setup-aside">
        <h2>Your NVQ, step by step</h2>
        <ol className="setup-steps">
          <li className="is-current"><b>Join</b><span>Your work and details. We show your level and the documents you need.</span></li>
          <li><b>Knowledge test</b><span>Hear each question and answer by speaking.</span></li>
          <li><b>Show your skills</b><span>Film short clips of your work for the NVQ assessor.</span></li>
        </ol>
        <PainStack items={PAINS} />
      </aside>
      <main className="page form-page">
        <form className="cascade" onSubmit={next} noValidate key={step}>
          <div className="topnav">
            <button type="button" className="icon-btn" onClick={back} aria-label={step === 2 ? 'Back to your work' : profile ? 'Back to home' : 'Back to sign in'}>
              <Icon name="chevron-left" />
            </button>
            {askDetails && <span className="rec-code">{step} of 2</span>}
          </div>

          <header style={{ marginTop: 'var(--space-8)' }}>
            <h1 className="page-title">
              About <span className="accent">{step === 1 ? 'your work' : 'you'}</span>
            </h1>
            <p className="page-lead">
              {step === 1 ? 'We use this to find your NVQ level.' : 'Your application needs these. Write them as they are on your NIC.'}
            </p>
          </header>

          <div className="stack-lg" style={{ marginTop: 'var(--space-10)' }}>
            {step === 1 && <>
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
              <span className="section-label" id="trade-label">Your trade</span>
              <TradeSelect id="trade" labelId="trade-label" trades={TRADES} value={trade} onChange={setTrade} language={language} />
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
                    aria-describedby={askDetails ? undefined : 'years-hint'}
                    onChange={(e) => { setYears(e.target.value); clearError() }}
                    required
                  />
                  <span className="unit" aria-hidden="true">{yearsNum === 1 ? 'year' : 'years'}</span>
                </div>
                <button type="button" onClick={() => bump(1)} disabled={yearsNum >= MAX_YEARS} aria-label="One year more">
                  <Icon name="plus" size={26} />
                </button>
              </div>
              {!askDetails && (
                <p id="years-hint" className="form-hint">
                  For Level 4 you must be working as {aRole} now, with 4 years of direct experience (or 2 years after Level 2 or 3).
                </p>
              )}
            </section>

            {askDetails && <>
              <section>
                <span className="section-label" id="work-label">How do you work now?</span>
                <div className="rows" role="group" aria-labelledby="work-label" id="work-type" tabIndex={-1}>
                  {WORK_TYPES.map((id) => (
                    <button key={id} type="button" className="row-item choice-row" aria-pressed={workType === id} onClick={() => { setWorkType(id); clearError() }}>
                      <span className="body">
                        <span className="title">{WORK_LABELS[id][0]}</span>
                        {WORK_LABELS[id][1] && <span className="meta">{WORK_LABELS[id][1]}</span>}
                      </span>
                      <span className="tick" aria-hidden="true">{workType === id && <Icon name="check" size={18} />}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <span className="section-label" id="held-label">NVQ certificate you already have</span>
                <div className="choices" role="group" aria-labelledby="held-label">
                  {HELD.map(([level, label]) => (
                    <button key={level} type="button" className="choice" aria-pressed={heldLevel === level} onClick={() => setHeldLevel(level)}>
                      <span className="native">{label}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>}
            </>}

            {step === 2 && (
              <section>
                {field('fullName', 'Full name', { autoComplete: 'name', maxLength: 120 })}
                {field('nic', 'NIC number', { autoComplete: 'off', autoCapitalize: 'characters', maxLength: 14 })}
                {field('birthDate', 'Date of birth', { type: 'date' }, birthDateFromNic(person.nic) ? 'Filled in from your NIC number. Change it if it is wrong.' : undefined)}
                {field('address', 'Home address', { autoComplete: 'street-address', maxLength: 300 })}
                <div className="field">
                  <label className="section-label" htmlFor="district">District</label>
                  <select id="district" className="select" value={person.district} aria-invalid={bad === 'district'} onChange={(e) => setField('district', e.target.value)}>
                    <option value="" disabled>Choose</option>
                    {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div className="rec-proof">
                  <span className="ic"><Icon name="shield" size={18} /></span>
                  <span><b>Kept private.</b> Your details are stored for your NVQ application and are never sent to AI.</span>
                </div>
              </section>
            )}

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
              {saving ? 'Saving…' : !askDetails ? 'Save and see my tasks' : step === 1 ? 'Next' : 'Show my route'}
              {!saving && <Icon name="chevron-right" size={22} />}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}
