// Arched progress: one tick per criterion, laid on a half circle from left to right.
// Ticks fill in order: shown (brand), to redo (amber), still to film (grey).
const W = 320
const CX = W / 2
const CY = 168
const R_OUT = 150
const R_IN = 126

export default function ArcGauge({ covered, weak, total, label }) {
  const n = Math.max(total, 1)
  const ticks = Array.from({ length: n }, (_, i) => {
    const a = Math.PI - (i * Math.PI) / Math.max(n - 1, 1)
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const kind = i < covered ? 'covered' : i < covered + weak ? 'weak' : ''
    return { f: i / n, x1: CX + R_IN * cos, y1: CY - R_IN * sin, x2: CX + R_OUT * cos, y2: CY - R_OUT * sin, kind }
  })
  return (
    <svg className="arc-gauge" viewBox={`0 0 ${W} 176`} role="img" aria-label={label}>
      {ticks.map((k, i) => (
        <line key={i} className={k.kind} style={{ '--f': k.f.toFixed(3) }} x1={k.x1.toFixed(1)} y1={k.y1.toFixed(1)} x2={k.x2.toFixed(1)} y2={k.y2.toFixed(1)} />
      ))}
    </svg>
  )
}
