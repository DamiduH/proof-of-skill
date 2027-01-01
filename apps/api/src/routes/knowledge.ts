// The spoken knowledge test. The server picks the questions, keeps the clock and the marking points,
// and writes the result. An assessor then checks the AI's marks (routes/tests.ts) and an officer decides:
// nothing here says pass or fail.
//   POST /v1/knowledge/attempts                             pick questions, issue the spoken code
//   POST /v1/knowledge/attempts/:id/questions/:n/open       show question n and start its clock
//   GET  /v1/knowledge/attempts/:id/questions/:n/audio      the question read aloud (Gemini TTS)
//   POST /v1/knowledge/attempts/:id/questions/:n/upload-url one-time URL for the spoken answer
//   POST /v1/knowledge/attempts/:id/questions/:n/transcribe write the answer down
//   POST /v1/knowledge/attempts/:id/questions/:n/confirm    mark it (or leave it unanswered)
//   POST /v1/knowledge/attempts/:id/flags                   the worker left the app, or the camera stopped
//   POST /v1/knowledge/attempts/:id/recording-url           one-time URL for the camera recording
//   POST /v1/knowledge/attempts/:id/leave                   quit: once a question was shown, the test counts as it is
//   POST /v1/knowledge/attempts/:id/finish                  close the test and add up the marks
//   GET  /v1/knowledge/result                               the worker's test that counts, with the officer's decision
import { randomInt } from 'node:crypto'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  ANSWER_TAKES,
  AUDIO_MIME_TYPES,
  makeSpokenCode,
  MAX_AUDIO_BYTES,
  MAX_TEST_RECORDING_BYTES,
  QUESTION_SECONDS,
  RETAKE_SECONDS,
  t,
  TEST_QUESTIONS,
  type AnswerResult,
  type Lang,
  type LeaveTestResponse,
  type OpenQuestionResponse,
  type StartTestResponse,
  type TestResult,
  type TranscribeResponse,
} from '@pos/shared'
import { findQuestion, pickQuestions, scoreAnswer } from '@pos/shared/knowledge'
import type { AppEnv } from '../app.ts'
import { withoutReviewer } from './application.ts'
import { requireConsent } from '../lib/consent.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'
import { marksOf } from '../lib/test-marks.ts'
import type { KnowledgeAttempt, TestAnswer } from '../ports-rpl.ts'
import type { Deps } from '../ports.ts'

const Upload = z.object({ sizeBytes: z.number().int().positive(), mimeType: z.string().max(100) })
const Flag = z.object({ type: z.enum(['left-app', 'camera-stopped']), seconds: z.number().min(0).max(86400).optional() })

/** Slack for a slow connection between the phone's clock running out and its request arriving. */
const GRACE_MS = 10_000
const MAX_FLAGS = 100
/** Longer than any honest test takes. After this, a test that was never finished counts as quit. */
const QUIT_AFTER_MS = 45 * 60_000

export const knowledgeRoutes = new Hono<AppEnv>()

knowledgeRoutes.post('/attempts', async (c) => {
  const deps = c.get('deps')
  const { rpl, gemini, now, newId, config } = deps
  const { uid } = c.get('user')
  await requireConsent(deps, uid)
  const application = await rpl.getApplication(uid)
  if (!application) throw new ApiFailure(409, 'join_first', 'Fill in your details first.')
  if (!application.route.needsKnowledgeTest) throw new ApiFailure(409, 'not_level_4', 'The knowledge test is for Level 4.')

  // One result at a time: a new test only after the officer asks for it. A test left halfway counts too,
  // or a worker could start and quit until they had seen every question.
  const sent = await countedTest(deps, uid, application.trade, { startingAgain: true })
  if (sent && sent.review?.decision !== 'again') {
    if (!sent.review && sent.flags.some((f) => f.type === 'quit')) {
      throw new ApiFailure(409, 'test_quit', 'You left your last test before the end, so it went to a TVEC officer as it was. Please wait for their decision.')
    }
    throw sent.review
      ? new ApiFailure(409, 'already_approved', 'An officer has already approved your knowledge test.')
      : new ApiFailure(409, 'already_sent', 'Your test is with a TVEC officer. Please wait for their decision.')
  }
  const dayAgo = now().getTime() - 24 * 3600_000
  const recent = (await rpl.attemptsFor(uid)).filter((a) => Date.parse(a.startedAt) > dayAgo)
  if (recent.length >= config.testsPerDay) throw new ApiFailure(429, 'too_many_tests', 'You have used all your tests for today. Try again tomorrow.')

  const questions = pickQuestions(application.trade, TEST_QUESTIONS, randomInt)
  const attempt: KnowledgeAttempt = {
    id: newId(),
    uid,
    trade: application.trade,
    language: application.language,
    spokenCode: makeSpokenCode(),
    startedAt: now().toISOString(),
    finishedAt: null,
    status: 'open',
    answers: questions.map((q) => ({
      questionId: q.id, state: 'waiting', closesAt: null, takes: 0, audioPath: null, mimeType: null, transcript: null, marks: 0, covered: [],
    })),
    flags: [],
    recordingPath: null,
  }
  await rpl.createAttempt(attempt)

  // Prepare the audio while the worker reads out the code, one at a time to stay inside the free tier.
  void (async () => {
    for (const q of questions) await spoken(gemini, q.id, application.language).catch(() => {})
  })()
  return c.json<StartTestResponse>({ attemptId: attempt.id, spokenCode: attempt.spokenCode, questions: questions.length }, 201)
})

knowledgeRoutes.post('/attempts/:id/questions/:n/open', async (c) => {
  const { rpl, now } = c.get('deps')
  const { uid } = c.get('user')
  const id = c.req.param('id')
  const n = Number(c.req.param('n'))
  const mine = own(await rpl.getAttempt(id), uid)
  // Two tests started side by side would show two sets of questions, so only one can go on.
  if (!questionShown(mine) && (await rpl.attemptsFor(uid)).some((a) => a.id !== id && a.status === 'open' && (questionShown(a) || a.startedAt > mine.startedAt))) {
    throw new ApiFailure(409, 'test_replaced', 'You have another test open. Close this one.')
  }
  const attempt = await rpl.changeAttempt(id, change(uid, (a) => {
    const answer = answerAt(a, n)
    if (a.answers.slice(0, n).some((x) => x.state !== 'done')) throw new ApiFailure(409, 'wrong_order', 'Finish the question before this one.')
    if (answer.state !== 'waiting') return
    answer.state = 'open'
    answer.closesAt = new Date(now().getTime() + QUESTION_SECONDS * 1000).toISOString()
  }))
  const answer = attempt.answers[n]!
  return c.json<OpenQuestionResponse>({ question: questionText(answer, attempt.language), secondsLeft: secondsLeft(answer, now()) })
})

knowledgeRoutes.get('/attempts/:id/questions/:n/audio', async (c) => {
  const { rpl, gemini } = c.get('deps')
  const attempt = own(await rpl.getAttempt(c.req.param('id')), c.get('user').uid)
  const answer = answerAt(attempt, Number(c.req.param('n')))
  if (answer.state === 'waiting') throw new ApiFailure(409, 'not_open', 'Open this question first.')
  const result = await spoken(gemini, answer.questionId, attempt.language).catch((err) => {
    console.error('question audio failed', err)
    return null
  })
  if (!result) throw new ApiFailure(503, 'speech_unavailable', 'Reading aloud is not available right now.')
  return c.body(result.audio as never, 200, { 'Content-Type': result.mimeType, 'Cache-Control': 'private, no-store' })
})

knowledgeRoutes.post('/attempts/:id/questions/:n/upload-url', async (c) => {
  const { rpl, privateFiles, now } = c.get('deps')
  const { uid } = c.get('user')
  const n = Number(c.req.param('n'))
  const body = await readBody(c.req, Upload)
  const mimeType = body.mimeType.split(';')[0]!.trim()
  if (!(AUDIO_MIME_TYPES as readonly string[]).includes(mimeType)) throw new ApiFailure(415, 'unsupported_type', `Audio type ${mimeType} is not supported.`)
  if (body.sizeBytes > MAX_AUDIO_BYTES) throw new ApiFailure(413, 'too_large', 'This answer is too long. Please say it again, shorter.')

  const attempt = await rpl.changeAttempt(c.req.param('id'), change(uid, (a) => {
    const answer = answerAt(a, n)
    // 'uploading' again covers an upload that failed on a bad connection; it keeps the same take number.
    if (!['open', 'uploading', 'transcribed'].includes(answer.state)) throw new ApiFailure(409, 'not_open', 'This question is closed.')
    if (now().getTime() > Date.parse(answer.closesAt!) + GRACE_MS) throw new ApiFailure(410, 'time_up', 'Time is up for this question.')
    if (answer.state !== 'uploading') {
      if (answer.takes >= ANSWER_TAKES) throw new ApiFailure(409, 'no_retakes', 'You have already recorded this answer again.')
      answer.takes += 1
    }
    answer.state = 'uploading'
    answer.mimeType = mimeType
    answer.audioPath = `knowledge/${uid}/${a.id}/q${n + 1}-${c.get('deps').newId()}.${mimeType === 'audio/mp4' ? 'mp4' : 'webm'}`
  }))
  return c.json({ uploadUrl: await privateFiles.createUploadUrl(attempt.answers[n]!.audioPath!) })
})

knowledgeRoutes.post('/attempts/:id/questions/:n/transcribe', async (c) => {
  const { rpl, privateFiles, gemini, now } = c.get('deps')
  const { uid } = c.get('user')
  const id = c.req.param('id')
  const n = Number(c.req.param('n'))
  const before = own(await rpl.getAttempt(id), uid)
  const { state, audioPath, mimeType, questionId } = answerAt(before, n)
  if (before.status !== 'open' || state !== 'uploading') throw new ApiFailure(409, 'not_uploaded', 'Record your answer first.')
  const bytes = await privateFiles.download(audioPath!)
  if (!bytes) throw new ApiFailure(409, 'not_uploaded', 'Your answer has not arrived yet. Please try again.')
  if (bytes.byteLength > MAX_AUDIO_BYTES) throw new ApiFailure(413, 'too_large', 'This answer is too long.')

  let transcript: string
  try {
    transcript = await gemini.transcribe({ bytes, mimeType: mimeType!, question: t(findQuestion(questionId)!.question, before.language), language: before.language })
  } catch (err) {
    console.error('transcribe failed', id, err)
    throw new ApiFailure(502, 'transcribe_failed', 'We could not write down your answer. Please try again.')
  }
  const attempt = await rpl.changeAttempt(id, change(uid, (a) => {
    const answer = answerAt(a, n)
    if (answer.state !== 'uploading' || answer.audioPath !== audioPath) throw new ApiFailure(409, 'answer_replaced', 'A newer answer was sent.')
    answer.state = 'transcribed'
    answer.transcript = transcript
    // Waiting for Gemini shouldn't use up the worker's time to say it again.
    answer.closesAt = new Date(Math.max(Date.parse(answer.closesAt!), now().getTime() + RETAKE_SECONDS * 1000)).toISOString()
  }))
  const answer = attempt.answers[n]!
  return c.json<TranscribeResponse>({ transcript, canRetake: answer.takes < ANSWER_TAKES, secondsLeft: secondsLeft(answer, now()) })
})

knowledgeRoutes.post('/attempts/:id/questions/:n/confirm', async (c) => {
  const { rpl, gemini } = c.get('deps')
  const { uid } = c.get('user')
  const id = c.req.param('id')
  const n = Number(c.req.param('n'))
  // Claim the answer first, so a double tap can't mark it (and use Gemini) twice.
  const claimed = await rpl.changeAttempt(id, change(uid, (a) => {
    const answer = answerAt(a, n)
    if (['waiting', 'marking'].includes(answer.state)) throw new ApiFailure(409, 'not_open', 'This question is not ready to be marked.')
    if (answer.state === 'done') return
    if (!answer.transcript) {
      answer.state = 'done' // nothing said: no marks, and nothing to ask Gemini
      return
    }
    answer.state = 'marking'
  }))
  const { transcript, questionId, state } = claimed.answers[n]!
  if (state === 'done') return c.json<AnswerResult>(answerResult(claimed.answers[n]!, claimed.language))

  const question = findQuestion(questionId)!
  let score: ReturnType<typeof scoreAnswer> | null = null
  try {
    const raw = await gemini.markAnswer({ question: question.question.en, points: question.points, transcript: transcript! })
    if (!Array.isArray((raw as { points?: unknown } | null)?.points)) throw new Error('marking reply has no points')
    score = scoreAnswer(raw, question, transcript!)
  } catch (err) {
    console.error('marking failed', id, err)
  }
  const attempt = await rpl.changeAttempt(id, change(uid, (a) => {
    const answer = answerAt(a, n)
    if (!score) {
      answer.state = 'transcribed' // the worker can press the button again
      return
    }
    Object.assign(answer, { state: 'done', marks: score.marks, covered: score.covered })
  }))
  if (!score) throw new ApiFailure(502, 'marking_failed', 'We could not check your answer. Please try again.')
  return c.json<AnswerResult>(answerResult(attempt.answers[n]!, attempt.language))
})

knowledgeRoutes.post('/attempts/:id/flags', async (c) => {
  const { rpl, now } = c.get('deps')
  const body = await readBody(c.req, Flag)
  await rpl.changeAttempt(c.req.param('id'), change(c.get('user').uid, (a) => {
    if (a.flags.length >= MAX_FLAGS) return
    a.flags.push({ type: body.type, at: now().toISOString(), ...(body.seconds === undefined ? {} : { seconds: Math.round(body.seconds) }) })
  }))
  return c.json({ ok: true })
})

knowledgeRoutes.post('/attempts/:id/recording-url', async (c) => {
  const { rpl, privateFiles, newId } = c.get('deps')
  const { uid } = c.get('user')
  const body = await readBody(c.req, Upload)
  const mimeType = body.mimeType.split(';')[0]!.trim()
  if (!['video/webm', 'video/mp4'].includes(mimeType)) throw new ApiFailure(415, 'unsupported_type', `Video type ${mimeType} is not supported.`)
  if (body.sizeBytes > MAX_TEST_RECORDING_BYTES) throw new ApiFailure(413, 'too_large', 'The recording is too large.')
  const attempt = await rpl.changeAttempt(c.req.param('id'), change(uid, (a) => {
    a.recordingPath = `knowledge/${uid}/${a.id}/camera-${newId()}.${mimeType === 'video/mp4' ? 'mp4' : 'webm'}`
  }))
  return c.json({ uploadUrl: await privateFiles.createUploadUrl(attempt.recordingPath!) })
})

knowledgeRoutes.post('/attempts/:id/leave', async (c) => {
  const deps = c.get('deps')
  const attempt = own(await deps.rpl.getAttempt(c.req.param('id')), c.get('user').uid)
  const counts = attempt.status !== 'open' || questionShown(attempt)
  if (counts) await closeQuit(deps, attempt)
  return c.json<LeaveTestResponse>({ counts })
})

knowledgeRoutes.post('/attempts/:id/finish', async (c) => {
  const { rpl, privateFiles, now } = c.get('deps')
  const { uid } = c.get('user')
  const id = c.req.param('id')
  const before = own(await rpl.getAttempt(id), uid)
  if (before.status !== 'open') return c.json<TestResult>(testResult(before)) // a retry after a lost reply
  const recorded = before.recordingPath ? await privateFiles.exists(before.recordingPath) : false
  const attempt = await rpl.changeAttempt(id, change(uid, (a) => {
    if (a.answers.some((x) => x.state !== 'done')) throw new ApiFailure(409, 'not_finished', 'Answer every question first.')
    a.status = 'waiting-for-officer'
    a.finishedAt = now().toISOString()
    if (!recorded) {
      a.recordingPath = null
      a.flags.push({ type: 'no-recording', at: a.finishedAt })
    }
  }))
  return c.json<TestResult>(testResult(attempt))
})

knowledgeRoutes.get('/result', async (c) => {
  const deps = c.get('deps')
  const { uid } = c.get('user')
  const application = await deps.rpl.getApplication(uid)
  const latest = application && (await countedTest(deps, uid, application.trade))
  return c.json<{ result: TestResult | null }>({ result: latest ? testResult(latest) : null })
})

const questionShown = (a: KnowledgeAttempt) => a.answers.some((x) => x.state !== 'waiting')

/** Closes a test the worker left halfway. It keeps the marks it has, and the officer sees that it was quit. */
async function closeQuit({ rpl, privateFiles, now }: Deps, attempt: KnowledgeAttempt): Promise<KnowledgeAttempt> {
  if (attempt.status !== 'open') return attempt
  const recorded = attempt.recordingPath ? await privateFiles.exists(attempt.recordingPath) : false
  return rpl.changeAttempt(attempt.id, (current) => {
    if (current!.status !== 'open') return current!
    const at = now().toISOString()
    return { ...current!, status: 'waiting-for-officer', finishedAt: at, flags: [...current!.flags, { type: 'quit', at }], recordingPath: recorded ? current!.recordingPath : null }
  })
}

/** The worker's test that counts for a trade, after closing any they left halfway. */
export async function countedTest(deps: Deps, uid: string, trade: string, { startingAgain = false } = {}): Promise<KnowledgeAttempt | null> {
  const tooOld = deps.now().getTime() - QUIT_AFTER_MS
  const attempts = await Promise.all(
    (await deps.rpl.attemptsFor(uid)).map((a) => (questionShown(a) && (startingAgain || Date.parse(a.startedAt) < tooOld) ? closeQuit(deps, a) : a)),
  )
  return currentTest(attempts, trade)
}

/** The finished test that counts for a trade: the approved one if there is one, otherwise the newest. */
function currentTest(attempts: KnowledgeAttempt[], trade: string): KnowledgeAttempt | null {
  const finished = attempts.filter((a) => a.finishedAt && a.trade === trade).sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))
  return finished.find((a) => a.review?.decision === 'approved') ?? finished[0] ?? null
}

/** Same answer for "missing" and "someone else's", so ids can't be probed. */
function own(attempt: KnowledgeAttempt | null, uid: string): KnowledgeAttempt {
  if (!attempt || attempt.uid !== uid) throw new ApiFailure(404, 'test_not_found', 'No such test.')
  return attempt
}

/** A transaction step on the worker's own open test. `edit` changes the copy it is given. */
const change = (uid: string, edit: (attempt: KnowledgeAttempt) => void) => (current: KnowledgeAttempt | null) => {
  const attempt = structuredClone(own(current, uid))
  if (attempt.status !== 'open') throw new ApiFailure(409, 'test_closed', 'This test is finished.')
  edit(attempt)
  return attempt
}

function answerAt(attempt: KnowledgeAttempt, n: number): TestAnswer {
  const answer = Number.isInteger(n) ? attempt.answers[n] : undefined
  if (!answer) throw new ApiFailure(404, 'no_question', 'No such question.')
  return answer
}

const questionText = (answer: TestAnswer, language: Lang) => t(findQuestion(answer.questionId)!.question, language)
const secondsLeft = (answer: TestAnswer, now: Date) => Math.max(0, Math.round((Date.parse(answer.closesAt!) - now.getTime()) / 1000))

const answerResult = (answer: TestAnswer, language: Lang): AnswerResult => ({
  question: questionText(answer, language),
  transcript: answer.transcript,
  marks: answer.marks,
  outOf: findQuestion(answer.questionId)!.marks,
  covered: answer.covered,
})

function testResult(a: KnowledgeAttempt): TestResult {
  // The assessor's marks count once they have checked the answers.
  const answers = a.answers.map((x, n) => ({ ...answerResult(x, a.language), marks: marksOf(a, n) }))
  return {
    attemptId: a.id,
    review: a.review ? withoutReviewer(a.review) : null,
    finishedAt: a.finishedAt!,
    marks: answers.reduce((sum, x) => sum + x.marks, 0),
    outOf: answers.reduce((sum, x) => sum + x.outOf, 0),
    // A test left halfway names only the questions the worker saw: the others may come up next time.
    answers: answers.filter((_, i) => a.answers[i]!.closesAt),
    flags: a.flags,
  }
}

// Each question is read aloud once per language and kept in memory: there are only a few.
type Speech = Awaited<ReturnType<Deps['gemini']['speak']>>
const speech = new Map<string, Promise<Speech>>()
async function spoken(gemini: Deps['gemini'], questionId: string, language: Lang): Promise<Speech> {
  const key = `${questionId}:${language}`
  let job = speech.get(key)
  if (!job) speech.set(key, (job = gemini.speak(t(findQuestion(questionId)!.question, language))))
  try {
    const result = await job
    if (!result) speech.delete(key)
    return result
  } catch (err) {
    speech.delete(key)
    throw err
  }
}
