// Firebase Admin SDK: ID token and App Check verification, custom claims, Firestore.
// All of these work on the free Spark plan; only Cloud Functions would need Blaze.
import { cert, initializeApp, type App } from 'firebase-admin/app'
import { getAppCheck } from 'firebase-admin/app-check'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore'
import type { AuthService, ClipRecord, ReviewedClip, SavedClip, Store, Take, TakeStatus } from '../ports.ts'

export function initFirebase(serviceAccount: Record<string, string>): App {
  return initializeApp({ credential: cert(serviceAccount) })
}

export function firebaseAuthService(app: App): AuthService {
  const auth = getAuth(app)
  const appCheck = getAppCheck(app)
  return {
    async verifyIdToken(token) {
      const decoded = await auth.verifyIdToken(token)
      return { uid: decoded.uid, email: decoded.email ?? null, assessor: decoded.app_role === 'assessor', officer: decoded.tvec_officer === true }
    },
    async verifyAppCheck(token) {
      try {
        await appCheck.verifyToken(token)
        return true
      } catch {
        return false
      }
    },
    async setAssessor(email, assessor) {
      const user = await auth.getUserByEmail(email)
      const claims = { ...(user.customClaims || {}) }
      if (assessor) claims.app_role = 'assessor'
      else delete claims.app_role
      await auth.setCustomUserClaims(user.uid, claims)
      return { uid: user.uid }
    },
    async setOfficer(email, officer) {
      const user = await auth.getUserByEmail(email)
      const claims = { ...(user.customClaims || {}) }
      if (officer) claims.tvec_officer = true
      else delete claims.tvec_officer
      await auth.setCustomUserClaims(user.uid, claims)
      return { uid: user.uid }
    },
    async deleteUser(uid) {
      try {
        await auth.deleteUser(uid)
      } catch (err) {
        if ((err as { code?: string }).code !== 'auth/user-not-found') throw err
      }
    },
  }
}

const TAKES = 'takes'
const CLIPS = 'clips'

const toDate = (v: unknown): Date => (v instanceof Timestamp ? v.toDate() : new Date(v as string))

function readTake(id: string, data: FirebaseFirestore.DocumentData): Take {
  return { ...(data as Take), id, issuedAt: toDate(data.issuedAt), expiresAt: toDate(data.expiresAt) }
}

/** Firestore drops undefined fields only when told to; strip them here instead. */
const defined = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T

export function firestoreStore(app: App): Store {
  const db: Firestore = getFirestore(app)
  return {
    async createTake(take) {
      const { id, ...rest } = take
      await db.collection(TAKES).doc(id).create({ ...defined(rest), createdAt: FieldValue.serverTimestamp() })
    },
    async getTake(id) {
      const snap = await db.collection(TAKES).doc(id).get()
      return snap.exists ? readTake(id, snap.data()!) : null
    },
    async updateTake(id, patch) {
      const { id: _ignored, ...rest } = patch
      await db
        .collection(TAKES)
        .doc(id)
        .update({ ...defined(rest), updatedAt: FieldValue.serverTimestamp() })
    },
    async transitionTake(id, from: TakeStatus[], to: TakeStatus) {
      const ref = db.collection(TAKES).doc(id)
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref)
        if (!snap.exists) return null
        const take = readTake(id, snap.data()!)
        if (!from.includes(take.status)) return null
        tx.update(ref, { status: to, updatedAt: FieldValue.serverTimestamp() })
        return { ...take, status: to }
      })
    },
    async hasConsent(uid, version) {
      return (await db.doc(`users/${uid}/consents/${version}`).get()).exists
    },
    async countTakesSince(uid, since) {
      const q = db.collection(TAKES).where('uid', '==', uid).where('issuedAt', '>=', since)
      return (await q.count().get()).data().count
    },
    async createClip(clip: ClipRecord) {
      const ref = await db.collection(CLIPS).add({
        ...clip,
        recordedAt: FieldValue.serverTimestamp(), // server time, not the phone clock
      })
      return ref.id
    },
    async clipsFor(uid) {
      return (await db.collection(CLIPS).where('uid', '==', uid).get()).docs.map((d) => d.data() as ReviewedClip)
    },
    async savedClipsFor(uid) {
      return (await db.collection(CLIPS).where('uid', '==', uid).get()).docs.map((d) => {
        const data = d.data()
        return { ...data, docId: d.id, storagePath: data.storagePath ?? null, recordedAt: toDate(data.recordedAt) } as SavedClip
      })
    },
    async takesFor(uid) {
      return (await db.collection(TAKES).where('uid', '==', uid).get()).docs.map((d) => readTake(d.id, d.data()))
    },
    async deleteClips(docIds) {
      await Promise.all(docIds.map((id) => db.collection(CLIPS).doc(id).delete()))
    },
    async deleteTakes(ids) {
      await Promise.all(ids.map((id) => db.collection(TAKES).doc(id).delete()))
    },
    async deleteProfile(uid) {
      await db.recursiveDelete(db.doc(`users/${uid}`))
    },
    async getClip(docId) {
      const snap = await db.collection(CLIPS).doc(docId).get()
      if (!snap.exists) return null
      const d = snap.data()!
      return { uid: d.uid, storagePath: d.storagePath ?? null }
    },
  }
}
