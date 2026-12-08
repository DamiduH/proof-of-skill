# Proof of Skill

**Workers come back from the Gulf with years of skill and no paper to prove it. Their phone can now build that paper.**

Proof of Skill turns a worker's own work videos into an NVQ evidence portfolio for Recognition of Prior Learning (RPL) in Sri Lanka. The worker films short clips inside the app. Gemini checks each clip and maps it to the competency criteria for the trade, with timestamps. A coverage meter shows what is still missing. An NVQ assessor reviews the evidence, approves or rejects each item, and exports the portfolio as a PDF.

It is a **pre-assessment tool, not a certification**. The assessor decides, and the portfolio feeds into the normal RPL process, which still includes the practical test and the interview.

Built by team Division Zero for AI Kasthiram (GDG DevFest Sri Lanka 2026), Track 4: Future of Work. First trade: Cook, NVQ Level 4.

## How it works

1. **Set up.** The worker picks a language (Sinhala, Tamil or English) and confirms their experience.
2. **The app asks for a clip.** A fixed rule picks the next missing criterion. Each prompt has a *show* part and a *why* part, in the worker's language.
3. **The worker films in the app.** The camera opens in the page (no gallery picker). A random 4-digit code appears and the worker says it aloud. The app stores a coarse location (about 1 km), the server time and a SHA-256 hash of the clip.
4. **Instant feedback.** One Gemini call checks quality (light, work visible, code spoken) and maps the clip to the unit's criteria with timestamps. A weak clip can be re-taken on the spot.
5. **Coverage meter.** Each unit shows covered, weak or missing.
6. **Assessor review.** Clips are grouped by unit. Each clip shows its integrity badge (spoken code, coarse area, server time, SHA-256 with a "Check now" re-hash of the stored video) and clickable timestamps that seek the video. The assessor approves or rejects each criterion the clip gives evidence for. A rejection uses quick reasons with pre-written Sinhala and Tamil text (plus an optional note that Gemini translates); the assessor previews and edits the message before it goes to the worker as a re-take request, which sends them back to filming.
7. **Export.** Each unit exports as soon as it has approved evidence. The PDF follows the RPL evidence portfolio layout: cover with candidate details and declaration, one evidence table per unit, gaps, and assessor sign-off. It is rendered as HTML with Noto Sans Sinhala and Tamil so the scripts shape correctly, then captured page by page (jsPDF cannot shape Sinhala). Print gives a text-selectable version.

## Architecture

```
Phone browser (React + Vite, Firebase Hosting, HTTPS)
 ├─ getUserMedia + MediaRecorder ── 500 kbps WebM (Android) / MP4 (iPhone), ≤ 2 min
 ├─ crypto.subtle SHA-256, spoken code, coarse GPS
 ├─ Firebase AI Logic (Gemini Developer API) ◄── clip sent inline (≤ 14 MB) + JSON schema
 │     protected by App Check (reCAPTCHA v3, limited-use tokens)
 ├─ Firebase Auth (Google sign-in)
 ├─ Cloud Firestore ── users, clips (analysis, integrity fields, assessor decision)
 └─ Supabase Storage ── private bucket for assessor playback
       auth: Supabase Third-Party Auth trusts the Firebase ID token
```

| Piece | Where |
|---|---|
| Recording, hash, spoken code, GPS | `src/lib/recorder.js`, `src/lib/integrity.js`, `src/pages/Record.jsx` |
| Gemini calls and JSON schema | `src/lib/gemini.js`, `src/lib/prompts.js`, `src/lib/analysis-schema.js`, `prompts/` |
| Prompt test set and scoring | `eval/` |
| Competency checklist (16 units, 42 criteria, EN/SI/TA) | `src/data/cook-l4-checklist.json`, `src/lib/checklist.js` |
| Coverage rule | `src/lib/coverage.js` |
| Firestore data + rules | `src/lib/clips.js`, `firestore.rules` |
| Video storage | `src/lib/supabase.js`, `supabase/setup.sql` |
| Custom claims script | `scripts/set-claims.mjs` |

**Why Supabase for video:** new Firebase Storage buckets need the paid Blaze plan, and this project runs on free tiers only. Gemini never reads the stored file; it gets each clip inline from the browser, because the Gemini Developer API does not accept storage URLs.

## Setup

Requirements: Node 20+, a Firebase project (Spark plan), a Supabase project (free plan), the Firebase CLI.

### 1. Firebase

1. Create a project, add a **Web app**, copy its config.
2. **Authentication** → enable **Google**. Add your Hosting domain under Authorized domains.
3. **Firestore** → create database (production mode).
4. **AI Logic** → Get started → choose **Gemini Developer API**.
5. **App Check** → register the web app with **reCAPTCHA v3** (create a v3 site key at google.com/recaptcha/admin). Turn on enforcement for **AI Logic** once the app works. For local dev, copy the debug token the browser console prints and add it under App Check → Manage debug tokens.

### 2. Supabase

1. Create a project. Copy the URL and anon key.
2. **Authentication → Third-Party Auth → Add provider → Firebase**, enter your Firebase project ID.
3. Edit `supabase/setup.sql` (replace `YOUR_FIREBASE_PROJECT_ID`) and run it in the SQL Editor. It creates the private `clips` bucket and the row-level security policies.

### 3. Custom claims

Supabase only accepts Firebase tokens carrying `role: "authenticated"`. Cloud Functions need Blaze, so a local script sets it:

```bash
cd scripts && npm install
# Firebase console → Project settings → Service accounts → Generate new private key
# save as scripts/service-account.json (git-ignored, never commit)
node set-claims.mjs                        # all users get role=authenticated
node set-claims.mjs --assessor you@x.com   # make an assessor
node set-claims.mjs --watch                # keep new sign-ups updated while testing
```

Users pick up new claims on their next sign-in (or on token refresh within an hour).

### 4. Run

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

`VITE_USE_SAMPLE_ANALYSIS=true` makes the app use `src/data/sample-analysis.json` instead of calling Gemini, so screens can be built before the output format is frozen.

Phones need HTTPS for the camera. Test on a phone through Firebase Hosting:

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # pick your project
npm run deploy                # builds, deploys Hosting + Firestore rules
```

CI (`.github/workflows/ci.yml`) lints and builds every PR and deploys `main` to Hosting once the `FIREBASE_SERVICE_ACCOUNT` secret and the `VITE_*` repository variables are set.

## Gemini output format

**v1.0, frozen 9 Dec 2026 at noon (Colombo).** Schema: `src/lib/analysis-schema.js` (plain JSON Schema,
sent as `responseJsonSchema`). Sample: `src/data/sample-analysis.json`. Every response passes through
`normaliseAnalysis` in `src/lib/analysis.js` before the app stores it.

```json
{
  "schema_version": "1.0",
  "timeline": [{ "start": "00:08", "end": "00:41", "action": "Cuts carrot into julienne with a claw grip." }],
  "quality": { "lighting": "ok", "work_visible": true, "audio_clear": true,
               "spoken_code_heard": "4821", "spoken_code_match": true,
               "continuity": "continuous", "usable": true, "issues": [] },
  "matches": [{ "criterion_id": "M08.E2.PC1", "strength": "strong", "confidence": 0.86,
                "start": "00:08", "end": "00:41", "evidence": "Claw grip, even julienne and brunoise." }],
  "gaps": [{ "criterion_id": "M08.E2.PC1", "missing": "at least three named cuts" }],
  "safety_flags": [],
  "why_explanation": { "present": true, "start": "00:42", "end": "00:58", "summary": "…" },
  "retake_advice": "", "next_tip": "…", "summary": "…"
}
```

New in v1.0 (all additions, nothing renamed): `timeline`, `quality.continuity` (`continuous` or
`cut_suspected`), `gaps`, `safety_flags`. `spoken_code_match` is now computed in code from the heard digits.

## Prompt testing

Prompt versions live in `src/lib/prompt-versions/`, with notes and scores in `prompts/`. A hand-labelled
test set of cooking clips scores every version: `npm run eval`. Setup, label format and the recording
guide: [eval/README.md](eval/README.md).

## Safeguards

- **In-app recording only.** No gallery picker in normal use. A hidden developer switch (`?dev=1`) allows uploads for test clips; those are always labelled **"Uploaded: not verified"** and Firestore rules stop them claiming otherwise.
- **The hash shows a clip is unchanged since it was recorded in the app.** It does not prove the clip is real, and the app never says it does.
- **Location is coarse.** Coordinates are rounded to about 1 km and exact coordinates are never stored or shown.
- **Write-once integrity fields.** Firestore rules block changes to the hash, code, time, location and source after a clip is saved. Assessors can only write their decision.
- **Humans decide.** Gemini's output is advice to the assessor. Every approve or reject is a human action.
- **Private video.** Clips sit in a private bucket; only the worker and assessors can play them.
- **Camera blocked in in-app browsers.** WhatsApp and Facebook browsers get a clear "open in Chrome" message.

## Roadmap

GPS work diary, real submission to VTA or NAITA, Domestic Housekeeping and other trades, a native Android app with Play Integrity, and a Live API recording coach.

## Google AI used

Gemini API (video understanding, structured JSON output) through Firebase AI Logic, with prompts tuned in Google AI Studio.

## License

MIT
