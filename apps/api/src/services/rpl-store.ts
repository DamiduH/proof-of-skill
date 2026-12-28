// Firestore records for onboarding and the knowledge test. Times are stored as ISO strings.
import type { App } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import type { Application, FinalAssessment, KnowledgeAttempt, RplStore } from '../ports-rpl.ts'

export function firestoreRplStore(app: App): RplStore {
  const db = getFirestore(app)
  const applications = db.collection('applications')
  const attempts = db.collection('knowledgeAttempts')
  const finals = db.collection('finals')

  async function change<T extends object>(ref: FirebaseFirestore.DocumentReference, fn: (current: T | null) => T): Promise<T> {
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref)
      const next = fn(snap.exists ? (snap.data() as T) : null)
      tx.set(ref, next)
      return next
    })
  }

  return {
    async getApplication(uid) {
      const snap = await applications.doc(uid).get()
      return snap.exists ? (snap.data() as Application) : null
    },
    changeApplication: (uid, fn) => change<Application>(applications.doc(uid), fn),
    async listApplications(limit) {
      return (await applications.orderBy('updatedAt', 'desc').limit(limit).get()).docs.map((d) => d.data() as Application)
    },
    async createAttempt(attempt) {
      await attempts.doc(attempt.id).create(attempt)
    },
    changeAttempt: (id, fn) => change<KnowledgeAttempt>(attempts.doc(id), fn),
    async getAttempt(id) {
      const snap = await attempts.doc(id).get()
      return snap.exists ? (snap.data() as KnowledgeAttempt) : null
    },
    async attemptsFor(uid) {
      // One worker has a handful, so the caller filters by date and no composite index is needed.
      return (await attempts.where('uid', '==', uid).get()).docs.map((d) => d.data() as KnowledgeAttempt)
    },
    async createFinal(final) {
      await finals.doc(final.id).create(final)
    },
    changeFinal: (id, fn) => change<FinalAssessment>(finals.doc(id), fn),
    async getFinal(id) {
      const snap = await finals.doc(id).get()
      return snap.exists ? (snap.data() as FinalAssessment) : null
    },
    async finalsFor(uid) {
      return (await finals.where('uid', '==', uid).get()).docs.map((d) => d.data() as FinalAssessment)
    },
    async listFinals(limit) {
      return (await finals.orderBy('slot', 'desc').limit(limit).get()).docs.map((d) => d.data() as FinalAssessment)
    },
    async finishedFinals(before) {
      return (await finals.where('result.at', '<=', before).get()).docs.map((d) => d.data() as FinalAssessment)
    },
    async deleteApplication(uid) {
      await applications.doc(uid).delete()
    },
    async deleteAttempts(ids) {
      await Promise.all(ids.map((id) => attempts.doc(id).delete()))
    },
    async deleteFinals(ids) {
      await Promise.all(ids.map((id) => finals.doc(id).delete()))
    },
    async finalByCertificate(code) {
      const snap = await finals.where('certificate.code', '==', code).limit(1).get()
      return snap.empty ? null : (snap.docs[0]!.data() as FinalAssessment)
    },
  }
}
