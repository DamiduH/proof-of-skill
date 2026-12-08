# Agent notes for this repo

- React 19 + Vite, plain JS (no TypeScript). Mobile-first; test on a real phone via Firebase Hosting.
- Free tiers only: no Blaze, no Cloud Functions, no Vertex AI, no Firebase Storage.
- The app calls Gemini only through Firebase AI Logic (`firebase/ai`, `GoogleAIBackend`) in `src/lib/gemini.js`. Clips go inline, ≤ 14 MB, video part before the text. The only other caller is the scoring script `eval/run.mjs` (`@google/genai`, dev dependency, each member's own AI Studio key).
- The Gemini output format v1.0 is frozen (9 Dec noon). It lives in `src/lib/analysis-schema.js`, `src/lib/analysis.js` (clean-up) and `src/data/sample-analysis.json`. Change all three together, additions only, and bump `ANALYSIS_SCHEMA_VERSION`.
- Prompt changes: add a new file in `src/lib/prompt-versions/`, score it with `npm run eval`, and adopt it only with a better score and 0 false passes. Files imported by `eval/` must stay plain Node ESM (no JSON imports, `.js` extensions in relative imports).
- `npm test` runs the scorer tests.
- The checklist JSON (`src/data/cook-l4-checklist.json`) is owned by the content role. Read it through `src/lib/checklist.js`; don't hard-code criteria.
- Never weaken integrity: no gallery picker outside the dev switch, uploads always "Uploaded: not verified", hash wording "unchanged since recorded in the app", coarse location only.
- `npm run lint` and `npm run build` must pass before merging.

## Agent skills

Vetted skills for this stack live in `.agents/skills/` (Firebase AI Logic, Auth, Firestore, rules, Hosting, Supabase, React, Vite, Vitest, UI design, Playwright testing, promptfoo evals). Sources, pinned commits and project overrides are in `.agents/skills/README.md`. Where a skill conflicts with this file, this file wins.
