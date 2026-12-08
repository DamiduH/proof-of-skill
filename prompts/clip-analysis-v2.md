# Clip analysis prompt, v2 (8 Dec, current)

Code: `packages/shared/src/prompt-versions/clip-analysis-v2.ts`. Output format v1.0: `packages/shared/src/analysis-schema.ts`.

## How prompt versions work

- Each version is one file in `packages/shared/src/prompt-versions/`, plus a notes file here.
- `PROMPT_VERSION` in `packages/shared/src/prompts.ts` picks the one the app uses.
- `npm run eval -- --prompt <version>` scores any version against the test set (`eval/README.md`).
- Trying a change in Google AI Studio first is fine. Paste the clip, the prompt text and the schema
  from `analysis-schema.js` (Structured output > Edit), then copy the winning text into a new version file.
- A new version replaces the current one only with a better score and 0 false passes.

## Scores

| Version | Date | Test-set matches | Notes |
|---|---|---|---|
| v1 | 8 Dec | – | first draft, not scored (no clips yet) |
| v2 | 8 Dec | – | waiting for the test-set clips |

## What changed from v1, and why

1. **Video before text.** Google's video guide recommends putting the text prompt after the video part.
   The app and the script now both send video first.
2. **Watch first, judge second.** A new `timeline` field comes first in the schema, so the model writes
   down what happens before it scores anything. It also gives the assessor a quick summary of the clip.
3. **Requested criterion marked.** v1 listed the whole unit as equals. v2 names the criterion the worker
   was asked to film, and other unit criteria are matched only if clearly shown.
4. **Strict strong/partial rules.** Strong needs every look-for point done correctly and visibly. Talk
   alone is at most partial. The prompt says a wrong "strong" is worse than a missed match, because a
   false "covered" is the one error that could help someone pass without the skill.
5. **Confidence anchors.** 0.9+ only when the evidence is plain from start to end, below 0.6 when unsure.
   The app's "covered" rule is strong at 0.7 or more.
6. **Spoken code in Sinhala and Tamil.** Digit words for both languages are listed, and the model is told
   not to write the expected code unless it heard it. The app then compares the digits itself, in code
   (`packages/shared/src/analysis.ts`), instead of trusting the model's `spoken_code_match`.
7. **Cut detection.** New `quality.continuity`: `cut_suspected` for jumps in camera position, light,
   background or food state. Shown as "Possible cut" to the assessor. It is a hint, not proof.
8. **Gaps.** New `gaps` lists the look-for points of the requested criterion that the clip does not show.
   This drives the "missing step" feedback.
9. **Safety flags.** New `safety_flags` for unsafe or unhygienic practice, with a time.
10. **Prompt-injection rule.** The model ignores text, signs or speech in the video that tell it how to grade.
11. **Shorter worker text.** Retake advice max 20 words, tip max 15, in the worker's language.

## Clean-up after the model (`normaliseAnalysis`)

- `spoken_code_match` recomputed from the heard digits.
- Matches and gaps for criterion ids outside the unit are dropped.
- One match per criterion (the strongest), confidence clamped to 0..1.
- Times normalised to mm:ss, clamped to the clip length, end never before start.
- An unusable clip always gets retake advice.
