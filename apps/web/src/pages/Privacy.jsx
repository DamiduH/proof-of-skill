import { Link, useNavigate } from 'react-router-dom'
import { accountText } from '../lib/accountText'
import { useLanguage } from '../lib/language'
import { POLICY_DATE, PRIVACY_TEXT } from '../lib/privacyText'
import ContactCard from '../components/ContactCard'
import Icon from '../components/Icon'
import LanguageSwitch from '../components/LanguageSwitch'

// /privacy: the privacy policy, public, in all three languages. The words are in lib/privacyText.js.
export default function Privacy() {
  const [lang, chooseLanguage] = useLanguage()
  const navigate = useNavigate()
  const x = PRIVACY_TEXT[lang]
  const cameFromApp = window.history.state?.idx > 0

  // Buttons, not #links, so Back still leaves the page in one press.
  function goTo(id) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const title = document.getElementById(`policy-${id}`)
    title.focus({ preventScroll: true })
    title.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }

  return (
    <main className="wash" lang={lang}>
      <div className="page side-page policy">
        <div className="topnav">
          <button type="button" className="icon-btn back" onClick={() => (cameFromApp ? navigate(-1) : navigate('/'))} aria-label={x.back}><Icon name="chevron-left" /></button>
          <img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} />
        </div>
        <header>
          <h1 className="rec-title">{x.title}</h1>
          <p className="page-lead">{x.lead}</p>
          <p className="form-hint">{x.updated(POLICY_DATE)}</p>
          <LanguageSwitch lang={lang} onChange={chooseLanguage} />
          <nav className="policy-nav" aria-label={x.onThisPage}>
            <p className="section-label">{x.onThisPage}</p>
            {x.sections.map((s) => <button key={s.id} type="button" onClick={() => goTo(s.id)}>{s.title}</button>)}
          </nav>
        </header>
        {x.sections.map((s) => (
          <section key={s.id} aria-labelledby={`policy-${s.id}`}>
            <h2 id={`policy-${s.id}`} tabIndex={-1}>{s.title}</h2>
            <ul>{s.items.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
        ))}
        <ContactCard lang={lang} />
        <Link className="link" to="/delete-my-data">{accountText(lang).links.deleteData}</Link>
      </div>
    </main>
  )
}
