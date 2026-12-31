import { rplText } from '../lib/rplText'
import Icon from './Icon'

// The worker's saved details did not arrive (weak signal, server asleep). Never treat that as a new worker:
// say so and let them try again. `onLeave` is the button at the top: back, or sign out.
export default function LoadFailed({ lang, onRetry, onLeave, leaveLabel, leaveIcon = 'chevron-left' }) {
  const x = rplText(lang)
  return (
    <main className="wash rec-notice" lang={lang}>
      <div className="page cascade">
        <div className="topnav">
          <button type="button" className="icon-btn back" onClick={onLeave} aria-label={leaveLabel || x.back}><Icon name={leaveIcon} size={leaveIcon === 'logout' ? 20 : undefined} /></button>
        </div>
        <div className="notice-body" role="alert">
          <span className="icon-orb" aria-hidden="true"><Icon name="alert" size={28} /></span>
          <h1 className="rec-title">{x.setup.loadFailed}</h1>
          <p className="page-lead">{x.setup.checkConnection}</p>
        </div>
        <div className="sticky-cta">
          <button type="button" className="btn dark block cta" onClick={onRetry}>{x.tryAgain}</button>
        </div>
      </div>
    </main>
  )
}
