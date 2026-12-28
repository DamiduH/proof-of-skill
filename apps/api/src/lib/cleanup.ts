// Deletes what is no longer needed RETENTION_DAYS after a worker's final result: photos of documents and the
// face cut from the NIC, the knowledge test's camera video and spoken answers, and clips no assessor approved.
// Kept while the worker has an account: their details, approved clips, written answers and marks, results
// and the certificate. The privacy and consent texts promise exactly this, so change them together.
//
// planCleanup() only reads. server.ts runs cleanUp() when AUTO_DELETE_ON is true (packages/shared/src/retention.ts);
// `npm run cleanup:list -w apps/api` prints the plan and deletes nothing.
import { criteriaFor, RETENTION_DAYS, type DocumentType } from '@pos/shared'
import type { Deps, ReviewedClip } from '../ports.ts'
import type { Application } from '../ports-rpl.ts'

type Services = Pick<Deps, 'store' | 'storage' | 'rpl' | 'privateFiles' | 'now'>

export interface CleanupPlan {
  uid: string
  trade: string
  resultAt: string
  /** Paths in the clips bucket. */
  clipFiles: string[]
  clips: string[]
  takes: string[]
  /** Paths in the private bucket. */
  privateFiles: string[]
  documents: DocumentType[]
  attempts: string[]
}

/** An assessor approved at least one task in this clip. */
const approved = ({ decision }: ReviewedClip) =>
  decision?.items ? Object.values(decision.items).some((i) => i?.status === 'approved') : decision?.status === 'approved'

export async function planCleanup(deps: Services, days = RETENTION_DAYS): Promise<CleanupPlan[]> {
  const before = new Date(deps.now().getTime() - days * 24 * 3600_000).toISOString()
  const plans: CleanupPlan[] = []
  for (const uid of new Set((await deps.rpl.finishedFinals(before)).map((f) => f.uid))) {
    const finals = await deps.rpl.finalsFor(uid)
    for (const trade of new Set(finals.map((f) => f.trade))) {
      const results = finals.filter((f) => f.trade === trade).map((f) => f.result?.at)
      // Another final is booked, or a later result still counts its days: the evidence is needed.
      if (results.some((at) => !at || at > before)) continue
      const plan = await planFor(deps, uid, trade, (results as string[]).sort().at(-1)!)
      if (plan.clipFiles.length || plan.clips.length || plan.takes.length || plan.privateFiles.length || plan.documents.length || plan.attempts.length) plans.push(plan)
    }
  }
  return plans
}

/** Only things from before the result. Anything newer belongs to a next attempt and waits for its result. */
async function planFor({ store, storage, rpl, privateFiles }: Services, uid: string, trade: string, resultAt: string): Promise<CleanupPlan> {
  const end = Date.parse(resultAt)
  const inTrade = new Set(criteriaFor(trade).map((c) => c.id))

  const saved = await store.savedClipsFor(uid)
  const clips = saved.filter((c) => inTrade.has(c.criterionId) && c.recordedAt.getTime() < end && !approved(c))
  const gone = new Set(clips.map((c) => c.docId))
  const kept = saved.filter((c) => !gone.has(c.docId))
  const keptTakes = new Set(kept.map((c) => c.takeId))
  // Takes that never became a clip (refused, or left halfway) can still have a video in storage.
  const takes = (await store.takesFor(uid)).filter((k) => inTrade.has(k.criterionId) && k.issuedAt.getTime() < end && !keptTakes.has(k.id))
  const keptPaths = new Set(kept.map((c) => c.storagePath))
  const unused = new Set([...clips, ...takes].map((x) => x.storagePath).filter((p) => p && !keptPaths.has(p)))
  const clipFiles = (await storage.list(uid)).map((f) => f.path).filter((p) => unused.has(p))

  const attempts = (await rpl.attemptsFor(uid)).filter((a) => a.trade === trade && !a.recordingsDeletedAt && Date.parse(a.finishedAt ?? a.startedAt) < end)
  const files = (await Promise.all(attempts.map((a) => privateFiles.list(`knowledge/${uid}/${a.id}`)))).flat().map((f) => f.path)

  // The documents belong to the trade the worker is applying for now.
  const application = await rpl.getApplication(uid)
  const documents: DocumentType[] = []
  if (application?.trade === trade) {
    const keep = new Set<string>()
    for (const [type, d] of Object.entries(application.documents)) {
      if (!d.path) continue
      if (Date.parse(d.uploadedAt) < end) documents.push(type as DocumentType)
      else keep.add(d.path)
    }
    if (application.face && !documents.includes('nic')) keep.add(application.face.path)
    // Listed from storage, so photos that were replaced or never confirmed go too.
    const photos = (await Promise.all([privateFiles.list(`documents/${uid}`), privateFiles.list(`faces/${uid}`)])).flat()
    const old = new Set([...documents.map((d) => application.documents[d]!.path), documents.includes('nic') ? application.face?.path : undefined])
    files.push(...photos.filter((f) => old.has(f.path) || (f.createdAt.getTime() < end && !keep.has(f.path))).map((f) => f.path))
  }
  return { uid, trade, resultAt, clipFiles, clips: clips.map((c) => c.docId), takes: takes.map((k) => k.id), privateFiles: files, documents, attempts: attempts.map((a) => a.id) }
}

/** Files first, then the records that point to them: if a step fails, the next run finds the rest again. */
export async function cleanUp({ store, storage, rpl, privateFiles, now }: Services, plan: CleanupPlan): Promise<void> {
  await storage.remove(plan.clipFiles)
  await privateFiles.remove(plan.privateFiles)
  await store.deleteClips(plan.clips)
  await store.deleteTakes(plan.takes)
  const at = now().toISOString()
  for (const id of plan.attempts) {
    await rpl.changeAttempt(id, (a) => {
      if (!a) throw new Error(`test ${id} is gone`)
      return { ...a, recordingPath: null, answers: a.answers.map((x) => ({ ...x, audioPath: null })), recordingsDeletedAt: at }
    })
  }
  if (!plan.documents.length && !plan.privateFiles.length) return
  const last = (await rpl.finalsFor(plan.uid)).find((f) => f.result?.at === plan.resultAt)
  const removed = new Set<string | null | undefined>(plan.privateFiles)
  if (!(await rpl.getApplication(plan.uid))) return
  await rpl.changeApplication(plan.uid, (a) => {
    if (!a) throw new Error(`application ${plan.uid} is gone`)
    return withoutPhotos(a, plan, removed, last?.result?.outcome === 'competent')
  })
}

/**
 * After a competent result the officer's decisions stay, without the photos. After "not yet competent" the
 * worker may book another final, and its assessors need a face to compare, so the documents are asked for again.
 */
function withoutPhotos(a: Application, plan: CleanupPlan, removed: Set<string | null | undefined>, competent: boolean): Application {
  const { face, pendingFace, ...rest } = a
  const documents = { ...a.documents }
  for (const type of plan.documents) {
    const doc = documents[type]
    if (!doc || doc.uploadedAt >= plan.resultAt) continue // replaced while this was running
    if (competent) documents[type] = { ...doc, path: null }
    else delete documents[type]
  }
  return {
    ...rest,
    documents,
    pending: Object.fromEntries(Object.entries(a.pending).filter(([, path]) => !removed.has(path))),
    ...(face && !removed.has(face.path) ? { face } : {}),
    ...(pendingFace && !removed.has(pendingFace.path) ? { pendingFace } : {}),
  }
}
