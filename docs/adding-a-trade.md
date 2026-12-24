# Adding a trade

The app supports more than one trade. Each trade is one JSON checklist. Cook and Electrician (both NVQ
Level 4) are in now. Adding another trade is mostly content work. The code change is two lines.

## What the Electrician checklist is based on

`packages/shared/src/data/electrician-l4-checklist.json`: 8 units (`E40S001U01`–`E40S001U08`),
32 criteria (24 filmable). Its 8 knowledge questions are in `data/knowledge/electrician.json`.

- Source: TVEC's National Competency Standard and Curriculum for Electrician, **E40S001**
  (NVQ Levels 3 and 4). Unit and element codes are the NCS codes, e.g. `E40S001U03.E3` is
  unit 3 "Carry out electrical installations in buildings", element 3.
- NCS units: U01 OHS, U02 estimates, U03 building installations, U04 industrial/commercial
  installations, U05 commissioning/decommissioning/maintenance, U06 motors/generators/transformers,
  U07 control and protective switchgear, U08 PLC. NVQ Level 4 = U01–U07 + basic units BU1–BU3
  (`E40S001Q3L4`), or with U08 (`E40S001Q4L4`). BU1–BU3 (communication, literacy/numeracy,
  teamwork) are assessed separately and are not in the app.
- The NCS lists many small performance criteria per element. An app criterion groups several of
  them into one task a worker can film. Its `ncs_pc` field lists the NCS performance criteria it
  covers, so an assessor can trace it back. The wording of each app criterion is the team's.
- Knowledge questions come from TVEC's public NVQ L4 Electrician knowledge papers (2021, 2022).
- **Safety:** every filmable task is done on an isolated circuit or a training board, except
  live measurements. Prompts never ask a worker to work live.
- **Before real use:** have a qualified electrician or NVQ assessor check every criterion and
  look-for point, and a native speaker check the Sinhala and Tamil.

## Steps to add a new trade (e.g. Plumber, Welder)

1. **Get the source.** Get the TVEC NCS for the trade (nvq.gov.lk "NCS" search; the site blocks
   automated downloads, so download it in a browser), plus the workbook or past knowledge papers on
   tvec.gov.lk. Write down every document you used.
2. **Copy a checklist.** Copy `electrician-l4-checklist.json` to `<trade>-l<level>-checklist.json`
   in `packages/shared/src/data/`. Set:
   - `trade.id`: a short lowercase id (`plumber`). It is stored on every worker's profile, so don't
     change it later.
   - `trade.name` in `en`, `si` and `ta`, and `nvq_level`.
   - `source`: the documents, and an honest `status` and `what_works_today_note`.
3. **Write units and criteria.**
   - Ids must be unique across all trades. Use the NCS unit code as the unit id, then the NCS
     element number: `E40S001U03`, `E40S001U03.E3`, `E40S001U03.E3.PC1`. NCS codes already carry
     the trade, so they don't clash.
   - Put the NCS performance criteria each app criterion covers in `ncs_pc` (e.g. `["3.1","3.2"]`).
   - Mark each criterion `filmable: true` only if it can be shown in a 30–120 s phone clip. Theory
     items get `filmable: false`.
   - Each filmable criterion needs:
     - a `prompt.show`: what to film, as one concrete task;
     - a `prompt.why`: one thing to explain aloud;
     - both in `en`, `si` and `ta`;
     - 2–5 `look_for` points that a viewer can see or hear;
     - `suggested_clip_seconds`.
   - Keep technical words in English where workers use them (RCD, MCB).
4. **Add knowledge questions** from past papers in `data/knowledge/<trade>.json`, with the paper and
   question number, at least 5 of them. List the marking `points` and how many `marks` a full answer
   earns. Register the file in `packages/shared/src/knowledge.ts`. The web app must never import that
   file: it would put the marking points on the worker's phone.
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
