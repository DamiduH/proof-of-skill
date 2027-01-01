import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { accountText } from '../lib/accountText'
import { api, apiEnabled } from '../lib/api'
import { signOut, useAuth } from '../lib/auth'
import { useLanguage } from '../lib/language'
import { errorText } from '../lib/rplText'
import ContactCard from '../components/ContactCard'
import Icon from '../components/Icon'
import LanguageSwitch from '../components/LanguageSwitch'
import LoadingScreen from '../components/LoadingScreen'
import SignIn from './SignIn'

// /delete-my-data: a worker deletes their account and everything kept about them. Asks twice, then the server
// deletes (POST /v1/account/delete). Needs a sign-in but not the consent. `preview` (dev-only): a step, nothing is sent.
export default function DeleteData({ preview = null }) {
  const { user, loading } = useAuth()
  const [lang, chooseLanguage] = useLanguage()
  const navigate = useNavigate()
  const [step, setStep] = useState(preview || 'ask') // ask -> confirm -> deleting -> done
  const [error, setError] = useState(null)
  const text = accountText(lang)
  const x = text.remove
  const canDelete = apiEnabled || Boolean(preview)

  async function deleteAll() {
    if (preview) return setStep('done')
    setError(null)
    setStep('deleting')
    try {
      await api('/account/delete', { method: 'POST', body: { confirm: true } })
      setStep('done')
      await signOut()
    } catch (e) {
      setError(e)
      setStep('confirm')
    }
  }

  if (step === 'done') {
    return (
      <main className="wash rec-notice" lang={lang}>
        <div className="page">
          <div className="topnav"><img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} /></div>
          <div className="notice-body" role="status">
            <span className="icon-orb" aria-hidden="true"><Icon name="check" size={28} /></span>
            <h1 className="rec-title">{x.done}</h1>
            <p className="page-lead">{x.doneText}</p>
          </div>
          <div className="sticky-cta"><Link className="btn dark block cta" to="/">{x.toStart}</Link></div>
        </div>
      </main>
    )
  }
  if (loading) return <LoadingScreen />
  if (!user) return <SignIn />

  const busy = step === 'deleting'
  return (
    <main className="wash" lang={lang}>
      <div className="page side-page policy">
        <div className="topnav">
          <button type="button" className="icon-btn back" disabled={busy} onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))} aria-label={x.back}><Icon name="chevron-left" /></button>
        </div>
        <header>
          <h1 className="rec-title">{x.title}</h1>
          <p className="page-lead">{x.lead}</p>
          {user.email && <p className="form-hint">{x.account(user.email)}</p>}
          <LanguageSwitch lang={lang} onChange={chooseLanguage} />
        </header>
        <section aria-labelledby="goes-title">
          <h2 id="goes-title">{x.goes}</h2>
          <ul>{x.items.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="form-hint">{x.stays}</p>
        </section>

        {error && (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-6)' }}>
            <Icon name="alert" size={20} />
            <div className="body small">{errorText(error, lang)}</div>
          </div>
        )}
        {(!canDelete || error?.code === 'staff_account') && <ContactCard lang={lang} />}
        {!canDelete ? <p className="form-hint">{x.noServer}</p> : step === 'ask' ? (
          <button type="button" className="btn danger block cta" onClick={() => setStep('confirm')}><Icon name="trash" size={20} />{x.next}</button>
        ) : (
          <section aria-labelledby="sure-title">
            <h2 id="sure-title" role="alert">{x.sure}</h2>
            <div className="stack-sm" style={{ marginTop: 'var(--space-4)' }}>
              <button type="button" className="btn danger block cta" onClick={deleteAll} disabled={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}{busy ? x.deleting : x.yes}
              </button>
              <button type="button" className="btn secondary block cta" onClick={() => { setError(null); setStep('ask') }} disabled={busy}>{x.no}</button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
