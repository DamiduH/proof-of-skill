// accessLog/{id} in Firestore. Only the API reads or writes it: firestore.rules lets no browser in.
import type { App } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import type { AccessLogEntry } from '@pos/shared'
import type { AccessLog } from '../ports.ts'

export function firestoreAccessLog(app: App): AccessLog {
  const db = getFirestore(app)
  const log = db.collection('accessLog')
  return {
    async record(id, entry) {
      await db.runTransaction(async (tx) => {
        const ref = log.doc(id)
        const snap = await tx.get(ref)
        if (snap.exists) tx.update(ref, { lastAt: entry.at })
        else tx.create(ref, { ...entry, lastAt: entry.at })
      })
    },
    async latest(limit) {
      return (await log.orderBy('at', 'desc').limit(limit).get()).docs.map((d) => d.data() as AccessLogEntry)
    },
    async removeFor(uid) {
      for (;;) {
        const snap = await log.where('uid', '==', uid).limit(400).get()
        if (snap.empty) return
        const batch = db.batch()
        for (const d of snap.docs) batch.delete(d.ref)
        await batch.commit()
      }
    },
  }
}
