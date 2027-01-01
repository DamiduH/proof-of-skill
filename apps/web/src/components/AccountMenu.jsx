import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { signOut } from '../lib/auth'
import { workText } from '../lib/workText'
import Icon from './Icon'

// The worker's menu at the top of Home: Profile and Sign out. A button that shows a short list, so Tab
// moves through it as usual. Escape, a tap outside or tabbing past the end closes it.
export default function AccountMenu({ lang }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const listId = useId()
  const x = workText(lang).home

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function onKeyDown(e) {
    if (e.key !== 'Escape' || !open) return
    setOpen(false)
    triggerRef.current?.focus()
  }
  // Safari gives no target when a button is tapped, so only a real move elsewhere closes the menu.
  function onBlur(e) {
    if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget)) setOpen(false)
  }

  return (
    <div className="account-menu" ref={rootRef} onKeyDown={onKeyDown} onBlur={onBlur}>
      <button ref={triggerRef} type="button" className="icon-btn" aria-label={x.account} aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
        <Icon name="user" size={20} />
      </button>
      {open && (
        <ul id={listId}>
          <li><Link to="/profile"><Icon name="user" size={20} />{x.profile}</Link></li>
          <li><button type="button" onClick={signOut}><Icon name="logout" size={20} />{x.signOut}</button></li>
        </ul>
      )}
    </div>
  )
}
