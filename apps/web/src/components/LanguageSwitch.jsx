import { LANGUAGES } from '../lib/languages'

const LABEL = { si: 'භාෂාව', ta: 'மொழி', en: 'Language' }

/** The three language buttons on pages a worker sees before they have a profile. */
export default function LanguageSwitch({ lang, onChange, small = false }) {
  return (
    <div className={`segmented${small ? ' sm' : ''}`} role="group" aria-label={LABEL[lang]}>
      {LANGUAGES.map(([code, name]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => onChange(code)}>{name}</button>
      ))}
    </div>
  )
}
