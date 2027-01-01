// Final assessment and certificate. Two assessors mark every unit on their own; neither sees the
// other's marks until both have sent theirs. They settle the units where they differ, and the result
// follows from their marks. A simulation: nothing here is an official TVEC result.
// Worker:
//   GET  /v1/final                              what is still missing, times to pick, the booking, the result
//   POST /v1/final/book                         book a time, or change it before an assessor joins
// Assessor:
//   GET  /v1/portfolios/:uid                    is this worker's portfolio approved for the final?
//   POST /v1/portfolios/:uid/decision           approve it (the pre-assessment), or take that back
//   GET  /v1/finals                             booked and finished finals
//   GET  /v1/finals/:id                         one final, with only what this assessor may see
//   POST /v1/finals/:id/join                    take one of the two seats
//   GET  /v1/finals/:id/face                    the face cropped from the NIC, while the final is open
//   POST /v1/finals/:id/sheet                   send marks, or change them where the two differ
// Anyone:
//   GET  /public/certificates/:code             the check page behind the QR code
import { randomInt } from 'node:crypto'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  CERTIFICATE_CODE,
  checklistFor,
  differingUnits,
  FINAL_ASSESSORS,
  finalSlots,
  makeCertificateCode,
  MIN_APPROVED_TASKS,
  OPTIONAL_DOCUMENTS,
  t,
  type AssessorFinal,
  type FinalListItem,
  type FinalMissing,
  type PlaybackResponse,
  type PublicCertificate,
  type WorkerFinal,
} from '@pos/shared'
import type { AppEnv } from '../app.ts'
import { requireConsent } from '../lib/consent.ts'
import { openFile } from '../lib/access-log.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'
import { reviewedTasks } from '../lib/reviewed-tasks.ts'
import type { Application, FinalAssessment, KnowledgeAttempt } from '../ports-rpl.ts'
import type { Deps } from '../ports.ts'
import { countedTest } from './knowledge.ts'

const Book = z.object({ slot: z.string().max(40) })
const Portfolio = z.object({ approved: z.boolean() })
const Sheet = z.object({ marks: z.record(z.string().max(40), z.enum(['competent', 'not-yet'])) })
const LIST_LIMIT = 100

/** What must be decided by an official before the final can be booked. */
function missingFor(a: Application | null, test: KnowledgeAttempt | null): FinalMissing[] {
  if (a?.route.level !== 4) return ['route']
  const missing: FinalMissing[] = []
  if (a.route.documents.some((d) => !OPTIONAL_DOCUMENTS.includes(d) && a.documents[d]?.review?.decision !== 'accepted')) missing.push('documents')
  if (test?.review?.decision !== 'approved') missing.push('test')
  if (a.portfolio?.trade !== a.trade) missing.push('portfolio')
  return missing
}

const newest = (finals: FinalAssessment[]) => [...finals].sort((a, b) => b.bookedAt.localeCompare(a.bookedAt))[0] ?? null

// ── Worker ──
export const finalRoutes = new Hono<AppEnv>()

async function workerView(deps: Deps, uid: string): Promise<WorkerFinal> {
  const { rpl, now } = deps
  const a = await rpl.getApplication(uid)
  const final = a && newest((await rpl.finalsFor(uid)).filter((f) => f.trade === a.trade))
  return {
    missing: missingFor(a, a && (await countedTest(deps, uid, a.trade))),
    slots: finalSlots(now()),
    final: final && {
      id: final.id,
      slot: final.slot,
      canChange: !final.assessors.length,
      result: final.result && { outcome: final.result.outcome, at: final.result.at, units: final.result.units },
      certificateCode: final.certificate?.code ?? null,
    },
  }
}

finalRoutes.get('/', async (c) => c.json(await workerView(c.get('deps'), c.get('user').uid)))

finalRoutes.post('/book', async (c) => {
  const deps = c.get('deps')
  const { rpl, now } = deps
  const { uid } = c.get('user')
  const { slot } = await readBody(c.req, Book)
  await requireConsent(deps, uid)
  if (!finalSlots(now()).includes(slot)) throw new ApiFailure(409, 'slot_gone', 'This time is not free any more. Please pick another.')
  const a = await rpl.getApplication(uid)
  if (!a || missingFor(a, await countedTest(deps, uid, a.trade)).length) {
    throw new ApiFailure(409, 'not_ready', 'You can book once your documents, knowledge test and portfolio are approved.')
  }
  const finals = await rpl.finalsFor(uid)
  const open = finals.find((f) => !f.result && f.trade === a.trade)
  if (open) {
    await rpl.changeFinal(open.id, (current) => {
      if (!current || current.assessors.length) throw new ApiFailure(409, 'already_started', 'Your assessors have already started. The time can’t change now.')
      return { ...current, slot }
    })
  } else {
    if (finals.some((f) => f.trade === a.trade && f.certificate)) throw new ApiFailure(409, 'already_certified', 'You already have your certificate.')
    // The number in the id makes a double tap fail instead of booking twice.
    await rpl.createFinal({
      id: `${uid}_${finals.length + 1}`,
      uid,
      trade: a.trade,
      language: a.language,
      fullName: a.fullName,
      slot,
      bookedAt: now().toISOString(),
      assessors: [],
      sheets: {},
      result: null,
      certificate: null,
    })
  }
  return c.json(await workerView(deps, uid))
})

// ── Assessor ──
const assessorOnly = (user: AppEnv['Variables']['user']) => {
  if (!user.assessor) throw new ApiFailure(403, 'assessor_only', 'Only assessors can open this.')
}
export const portfolioRoutes = new Hono<AppEnv>()
portfolioRoutes.use('*', async (c, next) => {
  assessorOnly(c.get('user'))
  await next()
})

const portfolioView = (a: Application | null) => ({ joined: Boolean(a), approvedAt: a?.portfolio?.trade === a?.trade ? (a?.portfolio?.at ?? null) : null })
portfolioRoutes.get('/:uid', async (c) => c.json(portfolioView(await c.get('deps').rpl.getApplication(c.req.param('uid')))))

portfolioRoutes.post('/:uid/decision', async (c) => {
  const { rpl, store, now } = c.get('deps')
  const by = c.get('user').uid
  const uid = c.req.param('uid')
  if (uid === by) throw new ApiFailure(403, 'own_application', 'You can’t approve your own portfolio.')
  const { approved } = await readBody(c.req, Portfolio)
  if (approved) {
    const trade = (await rpl.getApplication(uid))?.trade
    if (!trade) throw new ApiFailure(409, 'join_first', 'This worker has not filled in their details yet.')
    const tasks = reviewedTasks(await store.clipsFor(uid), trade)
    if (tasks.undecided) throw new ApiFailure(409, 'clips_undecided', 'Decide on every clip first.')
    if (tasks.approved < MIN_APPROVED_TASKS) throw new ApiFailure(409, 'no_approved_tasks', 'Approve a filmed task before you approve the portfolio.')
  }
  const saved = await rpl.changeApplication(uid, (current) => {
    if (!current) throw new ApiFailure(409, 'join_first', 'This worker has not filled in their details yet.')
    const { portfolio: _portfolio, ...rest } = current
    return approved ? { ...rest, portfolio: { trade: rest.trade, at: now().toISOString(), by } } : rest
  })
  return c.json(portfolioView(saved))
})

export const finalsRoutes = new Hono<AppEnv>()
finalsRoutes.use('*', async (c, next) => {
  assessorOnly(c.get('user'))
  await next()
  c.header('Cache-Control', 'private, no-store')
})

const sheetsOf = (f: FinalAssessment) => f.assessors.map((uid) => f.sheets[uid]).filter((s) => s !== undefined)
function stateOf(f: FinalAssessment): FinalListItem['state'] {
  if (f.result) return 'finished'
  if (sheetsOf(f).length === FINAL_ASSESSORS) return 'differ'
  return f.assessors.length ? 'marking' : 'booked'
}

finalsRoutes.get('/', async (c) => {
  const me = c.get('user').uid
  const finals = await c.get('deps').rpl.listFinals(LIST_LIMIT)
  return c.json({
    finals: finals.map((f): FinalListItem => ({
      id: f.id,
      fullName: f.fullName,
      trade: f.trade,
      slot: f.slot,
      state: stateOf(f),
      seatsTaken: f.assessors.length,
      mine: f.assessors.includes(me),
      sent: Boolean(f.sheets[me]),
      outcome: f.result?.outcome ?? null,
    })),
  })
})

function assessorView(f: FinalAssessment, me: string, hasFace: boolean): AssessorFinal {
  const other = f.assessors.find((uid) => uid !== me)
  const mine = f.sheets[me]?.marks ?? null
  const theirs = other ? f.sheets[other]?.marks : undefined
  const seated = f.assessors.includes(me)
  // Neither sees the other's marks before sending their own, so the two judgements stay separate.
  const both = seated && mine && theirs ? theirs : null
  return {
    id: f.id,
    uid: f.uid,
    fullName: f.fullName,
    trade: f.trade,
    language: f.language,
    slot: f.slot,
    state: stateOf(f),
    seated,
    seatsTaken: f.assessors.length,
    hasFace: hasFace && !f.result,
    mine,
    otherSent: Boolean(theirs),
    theirs: both,
    result: f.result,
  }
}
const found = (f: FinalAssessment | null): FinalAssessment => {
  if (!f) throw new ApiFailure(404, 'final_not_found', 'No such final assessment.')
  return f
}
const reply = async ({ rpl }: Deps, f: FinalAssessment, me: string) => assessorView(f, me, Boolean((await rpl.getApplication(f.uid))?.face))

finalsRoutes.get('/:id', async (c) => {
  const deps = c.get('deps')
  return c.json(await reply(deps, found(await deps.rpl.getFinal(c.req.param('id'))), c.get('user').uid))
})

finalsRoutes.post('/:id/join', async (c) => {
  const deps = c.get('deps')
  const me = c.get('user').uid
  const saved = await deps.rpl.changeFinal(c.req.param('id'), (current) => {
    const f = found(current)
    if (f.uid === me) throw new ApiFailure(403, 'own_application', 'You can’t assess yourself.')
    if (f.assessors.includes(me)) return f
    if (f.assessors.length >= FINAL_ASSESSORS) throw new ApiFailure(409, 'seats_taken', 'Two assessors have already joined.')
    return { ...f, assessors: [...f.assessors, me] }
  })
  return c.json(await reply(deps, saved, me))
})

finalsRoutes.get('/:id/face', async (c) => {
  const { rpl } = c.get('deps')
  const f = found(await rpl.getFinal(c.req.param('id')))
  if (!f.assessors.includes(c.get('user').uid)) throw new ApiFailure(403, 'join_final_first', 'Join this final assessment first.')
  const face = f.result ? undefined : (await rpl.getApplication(f.uid))?.face
  if (!face) throw new ApiFailure(404, 'no_file', 'There is no face photo to show.')
  return c.json<PlaybackResponse>(await openFile(c.get('deps'), c.get('user'), 'assessor', { uid: f.uid, item: 'face', ref: f.id, bucket: 'private', path: face.path }))
})

finalsRoutes.post('/:id/sheet', async (c) => {
  const deps = c.get('deps')
  const me = c.get('user').uid
  const { marks } = await readBody(c.req, Sheet)
  const saved = await deps.rpl.changeFinal(c.req.param('id'), (current) => {
    const f = found(current)
    if (!f.assessors.includes(me)) throw new ApiFailure(403, 'join_final_first', 'Join this final assessment first.')
    if (f.result) throw new ApiFailure(409, 'final_closed', 'This final assessment is finished.')
    const units = checklistFor(f.trade).units.map((u) => u.id)
    if (Object.keys(marks).length !== units.length || units.some((u) => !Object.hasOwn(marks, u))) {
      throw new ApiFailure(400, 'marks_missing', 'Mark every unit before you send.')
    }
    const other = f.assessors.find((uid) => uid !== me)
    const mine = f.sheets[me]?.marks
    const theirs = other && f.sheets[other]?.marks
    // Once the marks are shown to both, only the units they differ on are open.
    if (mine && theirs) {
      const open = differingUnits(mine, theirs)
      if (units.some((u) => marks[u] !== mine[u] && !open.includes(u))) throw new ApiFailure(409, 'unit_settled', 'You both agree on this unit already.')
    }
    const at = deps.now().toISOString()
    // In the checklist's order, whatever order the browser sent.
    const next: FinalAssessment = { ...f, sheets: { ...f.sheets, [me]: { at, marks: Object.fromEntries(units.map((u) => [u, marks[u]!])) } } }
    if (!theirs || differingUnits(next.sheets[me]!.marks, theirs).length) return next
    const agreed = next.sheets[me]!.marks
    const outcome = units.every((u) => agreed[u] === 'competent') ? 'competent' : 'not-yet'
    return {
      ...next,
      result: { outcome, at, units: agreed },
      certificate: outcome === 'competent' ? { code: makeCertificateCode(randomInt), issuedAt: at } : null,
    }
  })
  return c.json(await reply(deps, saved, me))
})

// ── The QR code's check page: no sign-in, and only what the certificate itself says ──
export const publicRoutes = new Hono<AppEnv>()
publicRoutes.get('/certificates/:code', async (c) => {
  const code = c.req.param('code').toUpperCase().replaceAll('-', '')
  const f = CERTIFICATE_CODE.test(code) ? await c.get('deps').rpl.finalByCertificate(code) : null
  if (!f?.certificate) throw new ApiFailure(404, 'certificate_not_found', 'No certificate has this code.')
  const { trade, units } = checklistFor(f.trade)
  c.header('Cache-Control', 'no-store')
  return c.json<PublicCertificate>({
    sample: true,
    code,
    fullName: f.fullName,
    trade: t(trade.name, 'en'),
    level: trade.nvq_level,
    issuedAt: f.certificate.issuedAt,
    units: units.map((u) => t(u.title, 'en')),
  })
})
