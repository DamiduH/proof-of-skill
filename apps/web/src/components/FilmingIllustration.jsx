// A phone filming an electrician at a wiring panel (a photo), seen through the app's own camera UI
// (REC timer, the code to say out loud, focus corners, shutter).
// Decorative: hidden from screen readers. Colours come from the --illo-* tokens via components.css.

export default function FilmingIllustration({ className = '' }) {
  return (
    <svg className={`illo ${className}`} viewBox="0 0 280 520" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="illo-screen"><rect x="12" y="12" width="256" height="496" rx="38" /></clipPath>
      </defs>

      {/* Phone body */}
      <rect className="illo-bezel" x="2" y="2" width="276" height="516" rx="48" />
      <rect className="illo-bezel-edge" x="4" y="4" width="272" height="512" rx="46" />

      <g clipPath="url(#illo-screen)">
        {/* The scene being filmed: a photo of an electrician at a wiring panel */}
        <image href="/signin-electrician.webp" x="12" y="12" width="256" height="496" preserveAspectRatio="xMidYMid slice" />

        {/* Camera UI */}
        <rect className="illo-island" x="114" y="22" width="52" height="16" rx="8" />
        <circle className="illo-hud" cx="38" cy="62" r="14" />
        <path className="illo-hud-line" d="M33 57 L43 67 M43 57 L33 67" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <circle className="illo-hud" cx="242" cy="62" r="14" />
        <path className="illo-hud-line" d="M236 60 A7 7 0 0 1 248 60 M248 64 A7 7 0 0 1 236 64" strokeWidth="2" strokeLinecap="round" fill="none" />
        <rect className="illo-hud" x="106" y="50" width="68" height="24" rx="12" />
        <circle className="illo-rec" cx="121" cy="62" r="4" />
        <text className="illo-text illo-time" x="131" y="66.5">0:42</text>

        <rect className="illo-hud" x="80" y="82" width="120" height="42" rx="14" />
        <text className="illo-text illo-say" x="140" y="96" textAnchor="middle">SAY THE CODE</text>
        <text className="illo-text illo-code" x="140" y="117" textAnchor="middle">4 7 2</text>

        <path className="illo-focus" d="M74 142 v-12 h12 M238 130 h12 v12 M250 372 v12 h-12 M86 384 h-12 v-12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />

        <rect className="illo-hud" x="60" y="420" width="160" height="26" rx="13" />
        <text className="illo-text illo-prompt" x="140" y="437" textAnchor="middle">Wire the new circuit</text>
      </g>
    </svg>
  )
}
