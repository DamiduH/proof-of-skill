import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { saveProfile } from '../lib/clips'
import { checklist, t } from '../lib/checklist'

// Step 0. MVP: trade fixed to Cook L4; employer letter is captured but the Gemini
// eligibility check is TODO (Antigravity): photo -> Gemini -> {employer, role, years, eligible}.
export default function Setup({ onSaved }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const [language, setLanguage] = useState('si')
  const [years, setYears] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    setSaving(true)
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
  }

  return (
    <main className="page">
      <h1>Set up</h1>
      <form className="card form" onSubmit={save}>
        <label>
          Trade
          <input value={`${t(checklist.trade.name, language)} · NVQ Level ${checklist.trade.nvq_level}`} disabled />
        </label>
        <label>
          Language
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="si">සිංහල</option>
            <option value="ta">தமிழ்</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          Years working as a cook
          <input type="number" min="0" step="0.5" value={years} onChange={(e) => setYears(e.target.value)} required />
        </label>
        <p className="muted small">
          Level 4 needs 4 years of direct experience, or 2 years after Level 2 or 3, and you must be working as a cook now.
        </p>
        <fieldset disabled>
          <legend>Employer letter (coming soon)</legend>
          <p className="muted small">You will photograph a letter from your employer and we check it.</p>
        </fieldset>
        <button className="btn" disabled={saving}>
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </form>
    </main>
  )
}
