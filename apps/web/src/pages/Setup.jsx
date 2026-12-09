import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { saveProfile } from '../lib/clips'
import { checklist, t } from '../lib/checklist'
import Icon from '../components/Icon'

const LANGUAGES = [
  ['si', 'සිංහල'],
  ['ta', 'தமிழ்'],
  ['en', 'English'],
]

// Step 0. MVP: trade fixed to Cook L4; employer letter is captured but the Gemini
// eligibility check is TODO (Antigravity): photo -> Gemini -> {employer, role, years, eligible}.
export default function Setup({ onSaved }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const [language, setLanguage] = useState('si')
  const [years, setYears] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const profile = await saveProfile(user.uid, {
        name: user.displayName || '',
        trade: checklist.trade.id,
        level: checklist.trade.nvq_level,
        language,
        yearsExperience: Number(years) || 0,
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
    <main className="page">
      <form onSubmit={save} className="stack-lg">
        <header className="stack-sm">
          <p className="eyebrow">Set up</p>
          <h1>About your work</h1>
          <p className="muted">This takes a minute. You can film your first clip right after.</p>
        </header>

        <div className="field">
          <span className="label">Trade</span>
          <div className="row-item" style={{ minHeight: 64 }}>
            <span className="icon-tile"><Icon name="tool" /></span>
            <span className="body">
              <span className="title" lang={language}>{t(checklist.trade.name, language)}</span>
              <span className="meta">NVQ Level {checklist.trade.nvq_level}</span>
            </span>
          </div>
        </div>

        <div className="field">
          <span className="label" id="lang-label">Language for instructions</span>
          <div className="segmented" role="group" aria-labelledby="lang-label">
            {LANGUAGES.map(([code, name]) => (
              <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => setLanguage(code)}>
                {name}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="label">Years working as a cook</span>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            placeholder="e.g. 6"
            value={years}
            onChange={(e) => setYears(e.target.value)}
            required
          />
          <span className="hint">
            Level 4 needs 4 years of direct experience, or 2 years after Level 2 or 3, and you must be working as a cook now.
          </span>
        </label>

        <div className="field">
          <span className="label">Employer letter</span>
          <div className="row-item" aria-disabled="true">
            <span className="icon-tile neutral"><Icon name="camera" /></span>
            <span className="body">
              <span className="title">Photograph your letter</span>
              <span className="meta">A letter from your employer. We will check it for you.</span>
            </span>
            <span className="pill pill-neutral no-dot">Soon</span>
          </div>
        </div>

        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} />
            <div className="body small">{error}</div>
          </div>
        )}

        <button className="btn lg block" disabled={saving || !years}>
          {saving ? 'Saving…' : 'Continue'}
          {!saving && <Icon name="chevron-right" size={22} />}
        </button>
      </form>
    </main>
  )
}
