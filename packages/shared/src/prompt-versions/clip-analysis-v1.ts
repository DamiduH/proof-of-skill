// clip-analysis-v1 (8 Dec 2026). Kept unchanged so the scoring script can compare versions.
// Notes and scores: prompts/clip-analysis-v1.md
import type { ClipPromptArgs } from '../prompts.ts'

export default function clipAnalysisV1({ tradeName, level, show, why, spokenCode, criteria, languageName }: ClipPromptArgs): string {
  const list = criteria
    .map((c) => `- ${c.id}: ${c.text}${c.lookFor.length ? `\n  look for: ${c.lookFor.join('; ')}` : ''}`)
    .join('\n')
  return `You are helping an NVQ assessor in Sri Lanka review evidence for Recognition of Prior Learning (RPL).
You see one video recorded on a worker's phone, in a real workplace kitchen. You do NOT certify anyone;
you only describe what the video shows so a human assessor can decide.

Trade: ${tradeName}, NVQ Level ${level}.
The worker was asked to film: "${show}" and to explain aloud: "${why}".
The worker was shown the code ${spokenCode} and asked to say it aloud at the start. It may be said in
Sinhala, Tamil or English.

Competency criteria for this unit:
${list}

Tasks:
1. Quality: is the light ok, is the work visible, is the audio clear? Write down the digits you hear
   for the code, or null. spoken_code_match is true only if they equal ${spokenCode}.
   usable is false if the work cannot be judged from the video.
2. For each criterion the video gives evidence for, give strength (strong or partial), confidence 0-1,
   start and end as mm:ss, and one sentence on what is seen. Only cite what is visible or audible.
   Do not list criteria with no evidence. Never guess.
3. Did the worker explain why? Give its time range and a one-line summary.
4. If the clip is not usable, write retake_advice: one short, kind instruction in ${languageName}.
   Otherwise an empty string.
5. next_tip: one short filming tip in ${languageName}.
6. summary: one sentence in English for the assessor.`
}
