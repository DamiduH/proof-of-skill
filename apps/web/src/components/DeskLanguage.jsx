import { LANGUAGES } from '../lib/languages'
import { deskText } from '../lib/deskText'

/** The assessor's language buttons, in the top bar of every assessor page. */
export function DeskLanguageSwitch({ lang, onChange }) {
  return (
    <div className="segmented sm as-lang" role="group" aria-label={deskText(lang).language}>
      {LANGUAGES.map(([code, name]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => onChange(code)}>{name}</button>
      ))}
    </div>
  )
}

/** Shown once, before the first assessor page, until a language is chosen. Not in one language, so in all three. */
export function DeskLanguageChoice({ onChange }) {
  return (
    <div className="desk as-shell">
      <header className="as-topbar">
        <img className="brand-logo" src="/logo.png" alt="bluetick" width={109} height={24} />
      </header>
      <main className="as-choose">
        <h1>
          <span lang="si">ඔබේ භාෂාව තෝරන්න</span>
          <span lang="ta">உங்கள் மொழியைத் தெரிவு செய்யுங்கள்</span>
          <span lang="en">Choose your language</span>
        </h1>
        <div className="choices">
          {LANGUAGES.map(([code, name]) => (
            <button key={code} type="button" className="choice" lang={code} onClick={() => onChange(code)}><span className="native">{name}</span></button>
          ))}
        </div>
      </main>
    </div>
  )
}
