# Adding a trade

The app supports more than one trade. Each trade is one JSON checklist. Cook and Electrician (both NVQ
Level 4) are in now. Adding another trade is mostly content work. The code change is two lines.

## What the Electrician checklist is based on

`packages/shared/src/data/electrician-l4-checklist.json`: 12 units (EL01–EL12), 20 criteria (17
filmable), 8 knowledge questions.

- The official TVEC Electrician National Competency Standard could not be downloaded before the
  deadline. The criteria are a team draft based on TVEC's public NVQ Level 4 Electrician knowledge
  papers (Mar/Apr 2021, July 2022) and common domestic and industrial installation practice. The PDF
  says so on every portfolio (`source.what_works_today_note`).
- Unit ids `EL01`… are ours, not NCS codes. Swap them for the official codes when the NCS arrives
  (see step 6 below).
- **Safety:** every filmable task is done on an isolated circuit or a training board, except
  live measurements. Prompts never ask a worker to work live.
- **Before real use:** have a qualified electrician or NVQ assessor check every criterion and
  look-for point, and a native speaker check the Sinhala and Tamil.

## Steps to add a new trade (e.g. Plumber, Welder)

1. **Get the source.** Look for the TVEC NCS (nvq.gov.lk NCS PDFs), the workbook, or past knowledge
   papers on tvec.gov.lk. Write down every document you used.
2. **Copy a checklist.** Copy `electrician-l4-checklist.json` to `<trade>-l<level>-checklist.json`
   in `packages/shared/src/data/`. Set:
   - `trade.id`: a short lowercase id (`plumber`). It is stored on every worker's profile, so don't
     change it later.
   - `trade.name` in `en`, `si` and `ta`, and `nvq_level`.
   - `source`: the documents, and an honest `status` and `what_works_today_note`.
3. **Write units and criteria.**
   - Ids must be unique across all trades. Use a trade prefix: `PL01`, `PL01.E1`, `PL01.E1.PC1`.
   - Mark each criterion `filmable: true` only if it can be shown in a 30–120 s phone clip. Theory
     items get `filmable: false`.
   - Each filmable criterion needs:
     - a `prompt.show`: what to film, as one concrete task;
     - a `prompt.why`: one thing to explain aloud;
     - both in `en`, `si` and `ta`;
     - 2–5 `look_for` points that a viewer can see or hear;
     - `suggested_clip_seconds`.
   - Keep technical words in English where workers use them (RCD, MCB).
4. **Add knowledge questions** from past papers under `knowledge_check.questions`, with the paper
   and question number.
5. **Register it.** In `packages/shared/src/checklist.ts`, import the JSON and add it to `CHECKLISTS`:
   ```ts
   import plumberData from './data/plumber-l4-checklist.json' with { type: 'json' }
   // ...
   plumber: plumberData as unknown as Checklist,
   ```
   The setup screen lists it automatically.
6. **Prompt wording.** `packages/shared/src/prompt-versions/clip-analysis-v3.ts` has a `WORDS`
   entry per trade (workplace, material, shared steps, same-task example, safety examples, "why"
   examples). Add one for the new trade. If you skip this, the trade gets Cook's kitchen wording,
   which confuses Gemini. Don't change the `cook` entry: its text is what was scored.
7. **Check it.** Run `npm test`. `packages/shared/test/trades.test.ts` checks:
   - every filmable criterion has `show`, `why` in three languages and `look_for` points;
   - ids are unique across trades;
   - the prompt uses the right trade.

   Then run `npm run dev`, create a new account, pick the trade on the setup screen, and record one
   clip for the first criterion.
8. **Test Gemini on it (optional).** Add a few labelled clips to an eval test set
   (`eval/README.md`; public YouTube clips work with `"youtube"` labels), and run
   `npm run eval -- --testset <file>`.

## How the code picks the trade

- The worker picks a trade on the setup screen. It is saved as `profile.trade`.
- `apps/web/src/lib/checklist.js` keeps an active trade. `App.jsx` and `Home.jsx` call
  `setActiveTrade(profile.trade)`, so the coverage meter and the "next clip" prompt follow it.
- The assessor page and the PDF export use `checklistFor(candidateProfile.trade)`.
- The API and Gemini prompt find the trade from the criterion id (`criterion.tradeId`). No API
  change is needed for a new trade.
- Existing profiles without a trade fall back to Cook.
