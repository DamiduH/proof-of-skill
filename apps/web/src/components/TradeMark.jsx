import Icon from './Icon'

// Hand-drawn mark for each trade: loose ink strokes with small gaps, like a quick pen sketch.
// Drawn in currentColor. Trades without a drawing yet fall back to the tool icon.
const MARKS = {
  cook: (
    <>
      <path d="M15 31 C6 31 3 23 8 18 C11 14.5 16.5 14 20 16" />
      <path d="M22.5 14.5 C26.5 8.5 33.5 4 41.5 4.2 C49 4.5 54.5 9.5 53.8 16.5" />
      <path d="M55.5 19 C61.5 22.5 60 30.5 51.5 32.5" />
      <path d="M20.5 32.5 C28 27.5 41 27 48.5 32" />
      <path d="M18.5 34 L18.8 44.5 C30 42.3 41 41.8 50.8 43.2" />
      <path d="M50.3 34.5 L50.6 40.5" />
      <path d="M29.5 27 L27.5 23" />
      <path d="M37.5 26.2 L38.6 18.5" />
      <path d="M44 27.5 L46.2 24" />
    </>
  ),
}

export default function TradeMark({ trade, size = 48 }) {
  const mark = MARKS[trade]
  if (!mark) return <Icon name="tool" size={size * 0.6} />
  return (
    <svg
      className="trade-mark"
      width={size}
      height={size * 0.75}
      viewBox="0 0 64 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {mark}
    </svg>
  )
}
