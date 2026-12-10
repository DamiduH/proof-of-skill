import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

// A stack of cards, each a problem a trade worker told us about and how bluetick answers it.
// The front card changes every few seconds on desktop (the panel is hidden on phones);
// hovering the stack pauses it. Positions and motion live in components.css (.pain-card[data-pos]).
const INTERVAL_MS = 5000

export default function PainStack({ items }) {
  const [active, setActive] = useState(0)
  const paused = useRef(false)
  const n = items.length

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)')
    let id
    const start = () => {
      clearInterval(id)
      if (wide.matches) id = setInterval(() => { if (!paused.current) setActive((a) => (a + 1) % n) }, INTERVAL_MS)
    }
    start()
    wide.addEventListener('change', start)
    return () => { clearInterval(id); wide.removeEventListener('change', start) }
  }, [n])

  return (
    <ul
      className="pain-stack"
      aria-label="What trade workers told us"
      onMouseEnter={() => { paused.current = true }}
      onMouseLeave={() => { paused.current = false }}
    >
      {items.map((p, i) => {
        const pos = (i - active + n) % n
        return (
          <li key={i} className="pain-card" data-pos={pos === n - 1 && n > 3 ? 'out' : Math.min(pos, 3)} aria-hidden={pos !== 0}>
            <p className="pain-quote">{'\u201c'}{p.quote}{'\u201d'}</p>
            <p className="pain-who">{p.who}</p>
            <p className="pain-fix"><Icon name="check" size={16} strokeWidth={3} />{p.fix}</p>
          </li>
        )
      })}
    </ul>
  )
}
