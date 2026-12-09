// A phone filming an electrician at an open breaker board, seen through the app's own camera UI
// (REC timer, the code to say out loud, focus corners, shutter).
// Flat character style: big figure, small head, oversized hands and shoes, long legs in a wide stance,
// overalls with a tool belt, no outlines, one darker tone for shading, quiet props in the background.
// Decorative: hidden from screen readers. Colours come from the --illo-* tokens via components.css.
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }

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
        {/* Wall with a few light bricks, ground shadow */}
        <rect className="illo-wall" x="12" y="12" width="256" height="496" />
        <rect className="illo-brick" x="16" y="166" width="20" height="9" />
        <rect className="illo-brick" x="20" y="316" width="28" height="9" />
        <rect className="illo-brick" x="232" y="132" width="30" height="9" />
        <rect className="illo-brick" x="246" y="146" width="18" height="9" />
        <rect className="illo-brick" x="244" y="330" width="22" height="9" />
        <rect className="illo-brick" x="132" y="332" width="30" height="9" />
        <rect className="illo-brick" x="146" y="346" width="20" height="9" />
        <ellipse className="illo-ground" cx="186" cy="478" rx="92" ry="8" />

        {/* Conduit in and out of the board */}
        <rect className="illo-overall" x="58" y="12" width="6" height="132" />
        <rect className="illo-overall-shade" x="72" y="12" width="6" height="132" />
        <path className="illo-metal" d="M60 298 v34 q0 6 -6 8 M74 298 v40 q0 6 -6 8" {...line} strokeWidth="5" />

        {/* Breaker board, door swung open towards the worker */}
        <rect className="illo-panel" x="30" y="138" width="96" height="164" />
        <rect className="illo-panel-inner" x="40" y="148" width="76" height="144" />
        <rect className="illo-panel" x="72" y="148" width="8" height="144" />
        <rect className="illo-module" x="50" y="184" width="48" height="38" />
        <circle className="illo-overall" cx="58" cy="194" r="2.6" />
        <circle className="illo-overall" cx="58" cy="206" r="2.6" />
        <rect className="illo-yellow" x="66" y="190" width="24" height="7" />
        <rect className="illo-metal" x="66" y="203" width="24" height="7" />
        <path className="illo-wire-red" d="M56 222 v66" {...line} strokeWidth="2.6" />
        <path className="illo-overall" d="M62 222 v66" {...line} strokeWidth="2.6" />
        <rect className="illo-yellow" x="84" y="222" width="6" height="66" />
        <path className="illo-panel-door" d="M126 138 L150 128 L150 312 L126 302 Z" />
        <path className="illo-yellow" d="M140 196 l-6 12 h6 l-4 12 l10 -15 h-6 l4 -9 Z" />

        {/* Toolbox on the floor */}
        <path className="illo-overall-shade" d="M44 368 v-10 h30 v10" {...line} strokeWidth="5" />
        <rect className="illo-yellow" x="28" y="368" width="64" height="44" />
        <rect className="illo-yellow-shade" x="28" y="368" width="64" height="10" />
        <rect className="illo-overall-shade" x="52" y="376" width="16" height="6" />

        {/* Far arm hanging, hand holding a coil of cable (behind the body) */}
        <path className="illo-yellow-shade" d="M216 196 Q232 194 236 212 L226 220 Z" />
        <path className="illo-skin-shade" d="M230 212 L238 262" {...line} strokeWidth="12" />
        <ellipse className="illo-skin-shade" cx="239" cy="272" rx="12" ry="14" />
        <ellipse className="illo-crease" cx="232" cy="282" rx="13" ry="18" {...line} strokeWidth="2" />
        <ellipse className="illo-crease" cx="236" cy="284" rx="11" ry="16" {...line} strokeWidth="2" />

        {/* Legs: back leg darker, wide stance, chunky shoes */}
        <path className="illo-overall-shade" d="M204 296 L232 294 L246 378 L264 452 L238 460 L220 382 Z" />
        <path className="illo-overall" d="M180 296 L210 298 L194 380 L178 460 L150 456 L164 376 Z" />
        <path className="illo-crease" d="M196 316 l-8 44 M186 404 l-4 30 M236 400 l8 34" {...line} strokeWidth="1.6" />
        <path className="illo-yellow" d="M150 454 L180 458 L182 476 L130 476 Q128 462 150 454 Z" />
        <path className="illo-yellow-shade" d="M130 470 h52 v6 h-52 Z" />
        <path className="illo-yellow" d="M238 458 L264 450 Q282 460 280 476 L236 476 Z" />
        <path className="illo-yellow-shade" d="M236 470 h44 v6 h-44 Z" />

        {/* Body: yellow shirt, overall bib and straps, belt with pouch and tools */}
        <path className="illo-yellow" d="M180 198 Q184 186 204 186 Q224 186 230 198 L232 262 L178 262 Z" />
        <path className="illo-overall" d="M186 214 L226 214 L230 300 L180 300 Z" />
        <path className="illo-overall" d="M190 216 L186 192 M222 216 L224 192" {...line} strokeWidth="6" />
        <rect className="illo-overall-shade" x="198" y="226" width="16" height="12" />
        <rect className="illo-yellow-shade" x="176" y="290" width="58" height="10" />
        <rect className="illo-module" x="198" y="291" width="10" height="8" />
        <path className="illo-overall-shade" d="M226 296 l4 -16" {...line} strokeWidth="4" />
        <rect className="illo-metal" x="230" y="278" width="10" height="5" transform="rotate(14 235 280)" />
        <path className="illo-yellow" d="M216 300 h22 v20 q0 8 -8 8 h-6 q-8 0 -8 -8 Z" />
        <path className="illo-yellow-shade" d="M216 306 h22" {...line} strokeWidth="2" />

        {/* Head: neck, face turned to the board, hard hat */}
        <rect className="illo-skin-shade" x="198" y="176" width="11" height="14" rx="3" />
        <circle className="illo-skin" cx="204" cy="168" r="13" />
        <circle className="illo-skin" cx="191" cy="171" r="3.2" />
        <circle className="illo-skin-shade" cx="212" cy="171" r="3.6" />
        <path className="illo-hair" d="M207 158 Q221 160 218 177 L213 175 L211 163 Z" />
        <circle className="illo-hair" cx="196" cy="167" r="1.6" />
        <path className="illo-hair" d="M195 177 q3 1.4 6 0" {...line} strokeWidth="1.4" />
        <path className="illo-yellow" d="M190 160 Q191 144 205 143 Q219 144 220 159 Z" />
        <path className="illo-yellow-shade" d="M182 160 L222 159 L222 164 L182 165 Z" />
        <path className="illo-yellow-shade" d="M204 144 v15" {...line} strokeWidth="3" />

        {/* Near arm reaching into the board, big hand with a screwdriver */}
        <circle className="illo-yellow" cx="186" cy="202" r="11" />
        <path className="illo-skin" d="M182 210 L160 236 L132 224" {...line} strokeWidth="12" />
        <rect className="illo-metal" x="98" y="211" width="20" height="3.4" rx="1.7" transform="rotate(-8 108 212)" />
        <rect className="illo-wire-red" x="114" y="206" width="14" height="9" rx="3" transform="rotate(-8 121 210)" />
        <ellipse className="illo-skin" cx="128" cy="218" rx="15" ry="12" />
        <path className="illo-skin-shade" d="M118 211 q8 -7 15 -2" {...line} strokeWidth="2.6" />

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

        <path className="illo-focus" d="M22 140 v-12 h12 M146 128 h12 v12 M158 300 v12 h-12 M34 312 h-12 v-12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />

        <rect className="illo-hud" x="60" y="420" width="160" height="26" rx="13" />
        <text className="illo-text illo-prompt" x="140" y="437" textAnchor="middle">Wire the new circuit</text>
      </g>
    </svg>
  )
}
