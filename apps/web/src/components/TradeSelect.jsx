import { useEffect, useId, useRef, useState } from 'react'
import { t } from '../lib/checklist'
import { workText } from '../lib/workText'
import Icon from './Icon'
import TradeMark from './TradeMark'

// Trade picker: a field that shows the chosen trade and opens a styled list of trades.
// Listbox pattern: the trigger is a button, the list uses aria-activedescendant for the
// keyboard-active row. Escape, Tab, picking a trade or a click outside closes it.
export default function TradeSelect({ id, labelId, trades, value, onChange, language }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const listRef = useRef(null)
  const listId = useId()
  const current = trades.find((tr) => tr.id === value) || trades[0]
  const optionId = (i) => `${listId}-opt-${i}`

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    listRef.current?.focus()
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function show() {
    setActive(Math.max(0, trades.findIndex((tr) => tr.id === value)))
    setOpen(true)
  }

  function pick(i) {
    onChange(trades[i].id)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function onTriggerKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show() }
  }

  function onListKey(e) {
    const last = trades.length - 1
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(last, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(last) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); triggerRef.current?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div className="trade-select" ref={rootRef} data-open={open || undefined}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="trade-card trade-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${labelId} ${id}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onTriggerKey}
      >
        <TradeMark trade={current.id} />
        <span className="grow">
          <span className="name" lang={language}>{t(current.name, language)}</span>
          <span className="meta">{workText(language).common.level(current.nvq_level)}</span>
        </span>
        <Icon name="chevron-down" size={22} className="chev" />
      </button>

      {open && (
        <ul
          id={listId}
          ref={listRef}
          className="trade-menu"
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={optionId(active)}
          onKeyDown={onListKey}
        >
          {trades.map((tr, i) => (
            <li
              key={tr.id}
              id={optionId(i)}
              role="option"
              aria-selected={tr.id === value}
              data-active={i === active || undefined}
              className="trade-option"
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <TradeMark trade={tr.id} />
              <span className="grow">
                <span className="name" lang={language}>{t(tr.name, language)}</span>
                <span className="meta">{workText(language).common.level(tr.nvq_level)}</span>
              </span>
              {tr.id === value && <Icon name="check" size={20} strokeWidth={2.5} className="tick" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
