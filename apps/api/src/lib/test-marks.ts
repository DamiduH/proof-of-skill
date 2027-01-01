// A knowledge test's marks: the assessor's once they have checked the answers, the AI's until then.
import { t, type CheckedAnswer } from '@pos/shared'
import { findQuestion } from '@pos/shared/knowledge'
import type { KnowledgeAttempt } from '../ports-rpl.ts'

export const marksOf = (a: KnowledgeAttempt, n: number) => a.check?.answers[n]?.marks ?? a.answers[n]!.marks

/** Every answer with all its marking points, for assessors and officers. Never for the worker. */
export const checkedAnswers = (a: KnowledgeAttempt): CheckedAnswer[] =>
  a.answers.map((x, n) => {
    const q = findQuestion(x.questionId)!
    const checked = a.check?.answers[n]
    return {
      question: t(q.question, a.language),
      questionEn: q.question.en,
      transcript: x.transcript,
      marks: marksOf(a, n),
      aiMarks: x.marks,
      outOf: q.marks,
      hasAudio: hasAudio(a, n),
      points: q.points.map((point) => {
        const quote = x.covered.find((k) => k.point === point)?.quote ?? null
        return { point, quote, covered: checked ? checked.points.includes(point) : quote !== null }
      }),
    }
  })

/** A transcript, even an empty one, means that the recording arrived. */
export const hasAudio = (a: KnowledgeAttempt, n: number) => a.answers[n]?.transcript != null && Boolean(a.answers[n]!.audioPath)

export const totals = (answers: { marks: number; outOf: number }[]) => ({
  marks: answers.reduce((sum, x) => sum + x.marks, 0),
  outOf: answers.reduce((sum, x) => sum + x.outOf, 0),
})
