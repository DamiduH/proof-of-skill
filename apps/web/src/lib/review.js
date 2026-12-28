// Assessor review: one decision per criterion ("item") per clip.
// A clip can give evidence for several criteria in its unit, so the assessor can
// approve one item and reject another from the same clip.
//
// Stored on the clip (the only field the assessor may write, see firestore.rules):
//   decision: {
//     items: { [criterionId]: { status: 'approved'|'rejected', reason, reasonCodes, workerMessage, workerLanguage, at, by } },
//     status: 'approved'|'rejected'|'mixed'|'pending',   // rollup, for quick reading
//     at, by,
//   }
// Older clips may have a clip-level { status, reason } with no items: that applies to every item.
import { findCriterion, instructionFor, t } from './checklist'

/** Criteria the assessor decides for this clip: the target criterion, then every criterion Gemini matched. */
export function reviewItems(clip) {
  const matches = clip.analysis?.matches || []
  const ids = [clip.criterionId, ...matches.map((m) => m.criterion_id)]
  const seen = new Set()
  const out = []
  for (const id of ids) {
    const criterion = findCriterion(id)
    if (!criterion || seen.has(id)) continue
    if (clip.unitId && criterion.unitId !== clip.unitId) continue
    seen.add(id)
    out.push({
      criterionId: id,
      criterion,
      target: id === clip.criterionId,
      matches: matches.filter((m) => m.criterion_id === id),
    })
  }
  return out
}

/** The decision for one item, or null if not decided yet. */
export function itemDecision(clip, criterionId) {
  const d = clip.decision
  if (!d) return null
  if (d.items) return d.items[criterionId] || null
  return d.status ? d : null // legacy clip-level decision
}

export function rollup(clip, items = clip.decision?.items || {}) {
  const ids = reviewItems(clip).map((i) => i.criterionId)
  const s = ids.map((id) => items[id]?.status)
  if (!s.length || s.some((x) => !x)) return s.some(Boolean) ? 'mixed' : 'pending'
  if (s.every((x) => x === 'approved')) return 'approved'
  if (s.every((x) => x === 'rejected')) return 'rejected'
  return 'mixed'
}

const millis = (ts) => (ts?.toMillis ? ts.toMillis() : ts?.seconds ? ts.seconds * 1000 : 0)

/**
 * Re-take requests the worker still has to act on: rejected items with no newer
 * clip filmed for the same criterion. Filming again closes the request (back to step 1).
 */
export function openRetakes(clips) {
  const out = []
  const seen = new Set()
  for (const clip of clips) {
    for (const [criterionId, d] of Object.entries(clip.decision?.items || legacyItems(clip))) {
      if (d.status !== 'rejected' || seen.has(criterionId)) continue
      const refilmed = clips.some((c) => c.criterionId === criterionId && millis(c.recordedAt) > millis(clip.recordedAt))
      if (refilmed || isApproved(criterionId, clips)) continue
      seen.add(criterionId)
      out.push({ clip, criterionId, criterion: findCriterion(criterionId), decision: d })
    }
  }
  return out
}

function legacyItems(clip) {
  const d = clip.decision
  return d?.status ? { [clip.criterionId]: d } : {}
}

export const isApproved = (criterionId, clips) => clips.some((c) => itemDecision(c, criterionId)?.status === 'approved')

/**
 * Approved evidence for a unit, for the portfolio: one row per criterion with every
 * approved clip that supports it.
 */
export function approvedByCriterion(clips, unitId) {
  const rows = new Map()
  for (const clip of clips) {
    if (unitId && clip.unitId !== unitId) continue
    for (const item of reviewItems(clip)) {
      const d = itemDecision(clip, item.criterionId)
      if (d?.status !== 'approved') continue
      if (!rows.has(item.criterionId)) rows.set(item.criterionId, { criterion: item.criterion, evidence: [] })
      rows.get(item.criterionId).evidence.push({ clip, matches: item.matches, decision: d })
    }
  }
  return [...rows.values()].sort((a, b) => a.criterion.id.localeCompare(b.criterion.id, 'en', { numeric: true }))
}

// Quick rejection reasons, as the worker reads them. The assessor's short names for them: lib/deskText.js, `reasons`.
// Sinhala/Tamil drafted by the team: needs a native-speaker check.
export const REJECT_REASONS = [
  {
    code: 'not_visible',
    en: 'Your work is not clearly visible. Hold the camera closer and film in good light.',
    si: 'ඔබේ වැඩ පැහැදිලිව පෙනෙන්නේ නැහැ. කැමරාව ළඟින් අල්ලාගෙන, හොඳ එළියක් ඇති තැනක රූගත කරන්න.',
    ta: 'உங்கள் வேலை தெளிவாகத் தெரியவில்லை. கேமராவை அருகில் பிடித்து, நல்ல வெளிச்சத்தில் வீடியோ எடுக்கவும்.',
  },
  {
    code: 'code_not_heard',
    en: 'We could not hear the code. Say the four numbers on the screen clearly at the start.',
    si: 'කේතය ඇසුණේ නැහැ. පටිගත කිරීම පටන් ගන්නකොට තිරයේ ඇති අංක හතර පැහැදිලිව කියන්න.',
    ta: 'குறியீடு கேட்கவில்லை. தொடக்கத்தில் திரையில் உள்ள நான்கு எண்களைத் தெளிவாகச் சொல்லுங்கள்.',
  },
  {
    code: 'incomplete',
    en: 'The task is not shown from start to finish. Film the whole task.',
    si: 'කාර්යය මුල සිට අගට පෙන්වා නැහැ. සම්පූර්ණ කාර්යයම රූගත කරන්න.',
    ta: 'வேலை தொடக்கம் முதல் முடிவு வரை காட்டப்படவில்லை. முழு வேலையையும் வீடியோ எடுக்கவும்.',
  },
  {
    code: 'no_why',
    en: 'You did not explain why. Say the reason aloud while you work.',
    si: 'ඔබ හේතුව පැහැදිලි කළේ නැහැ. වැඩ කරන අතරතුර හේතුව හඬ නගා කියන්න.',
    ta: 'நீங்கள் காரணத்தை விளக்கவில்லை. வேலை செய்யும்போது காரணத்தைச் சத்தமாகச் சொல்லுங்கள்.',
  },
  {
    code: 'safety',
    en: 'A safety or hygiene step was missed. Do it correctly and film again.',
    si: 'ආරක්ෂාව හෝ සනීපාරක්ෂාව පිළිබඳ පියවරක් මඟහැරුණා. එය නිවැරදිව කර නැවත රූගත කරන්න.',
    ta: 'பாதுகாப்பு அல்லது சுகாதாரப் படி ஒன்று தவறவிடப்பட்டது. அதைச் சரியாகச் செய்து மீண்டும் வீடியோ எடுக்கவும்.',
  },
  {
    code: 'wrong_task',
    en: 'This video does not show what was asked. Read the instruction again and film it.',
    si: 'මෙම වීඩියෝවෙන් ඉල්ලූ දේ පෙන්වන්නේ නැහැ. උපදෙස් නැවත කියවා රූගත කරන්න.',
    ta: 'இந்த வீடியோ கேட்டதைக் காட்டவில்லை. வழிமுறையை மீண்டும் படித்து வீடியோ எடுக்கவும்.',
  },
]

export const reasonByCode = (code) => REJECT_REASONS.find((r) => r.code === code)

/** English reason the assessor gave: picked quick reasons plus their own note. */
export function englishReason(codes, note) {
  return [...codes.map((c) => reasonByCode(c)?.en), note?.trim()].filter(Boolean).join(' ')
}

/** The reason of a saved decision in the reader's language. The assessor's own note stays as they wrote it. */
export function reasonIn(decision, lang) {
  const codes = decision.reasonCodes || []
  const saved = (decision.reason || '').trim()
  const picked = englishReason(codes, '')
  if (!saved.startsWith(picked)) return saved
  return [...codes.map((c) => t(reasonByCode(c), lang)), saved.slice(picked.length).trim()].filter(Boolean).join(' ')
}

/** Worker-facing strings for the re-take card (drafted si/ta: needs a native-speaker check). */
export const RETAKE_UI = {
  title: { en: 'Please film again', si: 'කරුණාකර නැවත රූගත කරන්න', ta: 'தயவுசெய்து மீண்டும் வீடியோ எடுக்கவும்' },
  button: { en: 'Film again', si: 'නැවත රූගත කරන්න', ta: 'மீண்டும் வீடியோ எடு' },
  from: { en: 'Message from the assessor', si: 'තක්සේරුකරුගේ පණිවිඩය', ta: 'மதிப்பீட்டாளரின் செய்தி' },
}

export const retakeHeading = (criterion, lang) =>
  instructionFor(criterion, lang).show || t(criterion.label, lang) || criterion.text
