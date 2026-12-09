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
  electrician: (
    <>
      <path d="M36 4 L22.5 25.5 L32 25.8" />
      <path d="M33.5 27 L27.5 44" />
      <path d="M29.5 41.5 L43.5 19.8 L35 19.5" />
      <path d="M36.8 17.6 L38.2 6" />
      <path d="M12 14 L17 18" />
      <path d="M10 26 L16.5 26" />
      <path d="M52 14 L47 18" />
      <path d="M54 26 L48 26" />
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
