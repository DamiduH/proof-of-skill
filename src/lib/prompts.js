// Prompt versions live in src/lib/prompt-versions/, one file each, with notes and test-set
// scores in prompts/clip-analysis-vN.md. The app uses PROMPT_VERSION; eval/run.mjs can run any.
import clipAnalysisV1 from './prompt-versions/clip-analysis-v1.js'
import clipAnalysisV2 from './prompt-versions/clip-analysis-v2.js'
import { instructionFor, t } from './checklist-core.js'

export const CLIP_PROMPTS = {
  'clip-analysis-v1': clipAnalysisV1,
  'clip-analysis-v2': clipAnalysisV2,
}

export const PROMPT_VERSION = 'clip-analysis-v2'

/** The prompt text for one clip. The video part goes BEFORE this text in the request. */
export function clipAnalysisPrompt(args, version = PROMPT_VERSION) {
  const build = CLIP_PROMPTS[version]
  if (!build) throw new Error(`Unknown prompt version ${version}`)
  return build(args)
}

export const LANGUAGE_NAMES = { si: 'Sinhala', ta: 'Tamil', en: 'English' }

/**
 * Arguments for clipAnalysisPrompt, built the same way in the app and in eval/run.mjs.
 * criteria: flat list from flattenCriteria(); the prompt gets the target's filmable unit criteria.
 * The show/why instruction is always the English text, whatever the worker's language.
 */
export function clipPromptArgs({ checklist, criteria, criterion, spokenCode, language }) {
  const { show, why } = instructionFor(criterion, 'en')
  return {
    tradeName: t(checklist.trade.name, 'en'),
    level: checklist.trade.nvq_level,
    show,
    why,
    spokenCode,
    target: criterion,
    criteria: criteria.filter((c) => c.unitId === criterion.unitId && (c.filmable || c.id === criterion.id)),
    languageName: LANGUAGE_NAMES[language] || 'English',
  }
}

export function retakeMessagePrompt({ reason, criterionText, languageName }) {
  return `An NVQ assessor rejected a worker's video evidence for: "${criterionText}".
Assessor's reason (English): "${reason}".
Write a short, kind re-take request to the worker in ${languageName}: what to film again and how.
Max 2 sentences. Plain words. Return only the message text.`
}
