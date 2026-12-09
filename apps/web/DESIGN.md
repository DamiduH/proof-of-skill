# Proof of Skill design system

Blue, calm and certain. Live reference: open **`/design`** in the running app (no sign-in).

| File | What it holds |
|---|---|
| `src/styles/tokens.css` | Colour, type, space, radius, shadow, control size and motion tokens. Change the look here. |
| `src/styles/base.css` | Reset, typography, mobile-native baseline (tap highlight, 16px inputs, safe areas). |
| `src/styles/components.css` | The components below, as plain CSS classes. |
| `src/styles/legacy.css` | Old class names restyled with the tokens. Shrinks as screens are rebuilt; delete at the end. |
| `src/components/Icon.jsx` | Line icons, 24px grid, 2px stroke, `currentColor`. |
| `src/pages/DesignSystem.jsx` | The `/design` page. Add every new component here. |

## Who it is for

**Workers** (electricians, masons, carpenters, cooks; many back from the Gulf). On a phone, often a cheap
Android, often outdoors, sometimes with gloves or wet hands, reading Sinhala or Tamil first. Some read
slowly. They need one clear action per screen and plain words.

**Assessors** (NVQ assessors, VTA/NAITA staff). On a PC, reviewing many clips in a row. They need density,
the video beside the criteria, the integrity facts in plain words, and keyboard shortcuts.

## Principles

1. **One thing per screen (worker).** One primary button, full width, within thumb reach. Everything else
   is secondary or a tap away.
2. **Readable in sunlight.** 17px body at weight 500, text contrast 4.5:1 or more, 48px minimum targets,
   56px for the main action.
3. **Status is colour + dot + word.** Never colour alone. *Missing* is grey (a to-do, not an error);
   red is only for *rejected* and real problems.
4. **Trust is visible.** Integrity details are written out (`Recorded in the app`, `unchanged since recorded
   in the app`, `Uploaded: not verified`). The wording rules in `AGENTS.md` win over any layout.
5. **Dense where it helps (assessor).** `.desk` on the page root switches to 15px text and 38px controls.
6. **Quiet motion.** Press feedback everywhere, short entrances, nothing on keyboard actions.

## Foundations

**Colour.** Brand `#007ffd` (`--brand`), deep `#0564c2` (`--brand-strong`), ink `#141414` (`--text`).
`#007ffd` with white text is 3.9:1, so it is for fills, icons, large text and the gradient; small blue
text on white uses `--brand-strong` (5.8:1). Components use semantic tokens only (`--surface`,
`--text-muted`, `--success-soft`…), never raw hex.

**Surfaces.** Worker screens: white canvas (`--bg`), grey filled tiles (`.tile`, `.row-item`, fields).
Assessor desk: grey canvas, white `.card`s. The blue `--gradient-hero` appears once, at the top of Home.

**Type.** Manrope (Google Fonts, loaded in `index.html`), with Noto Sans Sinhala / Tamil for those scripts.
Headings 700–800 with −0.02em tracking. `:lang(si)` and `:lang(ta)` get line-height 1.7 and no tracking, so
always set `lang` on text in the worker's language.

**Shape.** Pills for buttons and status; 16px radius for fields and rows; 24px for tiles and cards; 32px
for sheets and the hero.

**Motion.** `--ease-out` for anything entering or pressed, 120ms press / 180ms small UI / 400ms sheets.
Every `:hover` sits inside `@media (hover: hover) and (pointer: fine)`. Reduced motion zeroes durations.

## Components

| Class | Use |
|---|---|
| `.btn` (+ `.secondary` `.tonal` `.ghost` `.danger` `.success` `.dark` `.on-brand` `.glass`) | Buttons. Sizes `.sm` 36, default 48, `.lg` 56; `.block` for full width. |
| `.icon-btn` (+ `.plain` `.brand`) | Round icon button. Always give an `aria-label`. |
| `.link` | Text button (sign out, cancel). |
| `.topbar` | Big title left, icon button right. |
| `.tile`, `.card` | Grey filled block / white raised block. |
| `.action-tile` + `.fab` | The big "film the next clip" target. |
| `.hero` + `.sheet-over` | Blue header with a white sheet over it. |
| `.field` > `.label` `.input`/`.select`/`.textarea` `.hint` `.error` | Form fields. |
| `.segmented` | 2–4 options (language, filters). Children use `aria-pressed` or `aria-selected`. |
| `.rows` > `.row-item` (`.icon-tile` `.body` `.title` `.meta` `.trail`) | Tappable list rows. |
| `.lines` | Plain divided list. |
| `.setting` + `.value-pill` | Label with a current value to change. |
| `.pill pill-{covered,weak,missing,approved,rejected,pending,submitted,…}` | Status. |
| `.banner` (+ `.success` `.warning` `.danger`) | Inline messages; replaces `.warn-card`. |
| `.meter`, `.ring` (`--p`), `.steps` | Progress. |
| `.tabbar` | Floating bottom navigation (worker). |
| `.shutter` (+ `.recording`), `.spoken-code`, `.rec-badge` | Camera screen. |
| `.skeleton`, `.spinner`, `.empty`, `.enter` | Loading, empty, entrance. |
| `.desk`, `.shell` > `.sidebar` + `.main`, `.nav-item`, `.stats`/`.stat`, `.table`, `.kbd`, `.timestamp` | Assessor desk. |
| `.stack` `.stack-sm` `.stack-lg` `.cluster` `.spread` `.grow` | Layout helpers. |

## Rules for contributors

- Use tokens and these classes. Don't add hex colours or pixel font sizes in components.
- Don't add a UI library or Tailwind; JSX + these classes stays easy to edit in Antigravity.
- New component: add it to `components.css` and show it on `/design`.
- Every tappable thing: 48px minimum, `:active` feedback, hover gated by the media query.
- Icons sit next to a word on worker screens. Icon-only buttons need `aria-label`.
- Trade and unit visuals (emoji or icon) should come from the checklist JSON (content role), not be
  hard-coded per trade.

## Revamp plan

Each step is one screen, can land on its own, and keeps logic and data untouched (only JSX structure and
classes change). After each, delete the `legacy.css` rules it no longer uses and run `npm run check`.

1. **Shell and language.** Set `document.documentElement.lang` from `profile.language`; add the worker
   `.tabbar` (Home · Film · Portfolio) and use `.page.with-tabbar`; skeletons instead of "Loading…".
2. **Sign in.** `.glow` background, big headline, the three-script tagline with `lang`, `.btn.dark.lg.block`
   at the bottom. Assessors sign in on the same screen.
3. **Setup.** Step dots (`.steps`); trade as a read-only `.row-item` with its icon; language as
   `.segmented` with native script labels; years with `inputMode="decimal"`; employer letter as a
   disabled `.action-tile` "coming soon".
4. **Home.** `.hero` with `.ring` overall coverage and the trade; `.sheet-over` holding re-take
   `.banner.warning`s first, then the next-clip `.action-tile`, then units as `.row-item`s with status pills;
   "Send to assessor" as the one `.btn.lg.block`. Replace the 🎉/🗣 emoji in copy with `Icon`s.
5. **Coverage / unit detail.** `CoverageMeter` becomes a unit list (`.rows`) that opens a unit screen or a
   bottom sheet with criteria rows, each with a pill or a "Film" `.btn.sm`.
6. **Record.** Full-screen dark camera: close and flip `.icon-btn`s on top, `.rec-badge` timer,
   `.spoken-code` centred, instruction above a centred `.shutter`. Checking state as a full-screen
   progress with the steps (uploading, checking hash, checking with Gemini). Result as `.banner`s for
   quality chips and two buttons (Re-take, Done). The in-app-browser warning becomes a `.banner.warning`
   with a copy-link button. The dev upload stays behind `?dev=1`.
7. **Assessor desk.** `.desk` + `.shell`: candidate queue in the sidebar (search, Pending/All `.segmented`,
   `.nav-item` with pending count), `.stats` row, units as `.card`s, each clip as video + `IntegrityBadge` on
   the left and review items on the right. Keyboard: A approve, R reject, J/K next/previous (no animation).
   Below 1024px the sidebar stacks above.
8. **Integrity badge and analysis.** `IntegrityBadge` as a `.banner.success` / `.banner.danger` with a
   `.lines` list of facts; quality chips as pills; timestamps as `.timestamp` buttons. Wording unchanged.
9. **Export.** Screen chrome (toolbar, buttons) uses the system. The A4 sheets keep their own print styles;
   decide with the team whether the PDF moves from green to the brand blue (it is an official document, so
   a neutral black/grey with a blue accent is the safer choice).
10. **Clean up.** Delete `legacy.css`, then check every screen on a real phone (Firebase Hosting preview)
    and the desk at 1280px and 1920px.
