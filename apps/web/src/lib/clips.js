import { addDoc, collection, doc, getDoc, getDocs, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { db } from './firebase'
import { uploadClip, supabaseConfigured } from './supabase'
import { extFor, baseMime } from './recorder'
import { rollup } from './review'

export async function getProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? snap.data() : null
}

export async function saveProfile(uid, data) {
  const profile = { ...data, updatedAt: serverTimestamp() }
  await setDoc(doc(db, 'users', uid), profile, { merge: true })
  return profile
}

/**
 * Save one take. Upload to Supabase (assessor playback) is best effort:
 * if it fails, the evidence record is still kept and can be retried.
 */
export async function saveClip({ uid, blob, mimeType, durationSec, sha256, spokenCode, gpsArea, criterionId, unitId, source, analysis }) {
  const id = crypto.randomUUID()
  const storagePath = `${uid}/${id}.${extFor(mimeType)}`
  let uploadError = null
  if (supabaseConfigured) {
    try {
      await uploadClip(storagePath, blob, baseMime(mimeType))
    } catch (e) {
      uploadError = e.message || String(e)
    }
  } else {
    uploadError = 'Supabase not configured'
  }

  const ref = await addDoc(collection(db, 'clips'), {
    uid,
    clipId: id,
    criterionId,
    unitId,
    storagePath: uploadError ? null : storagePath,
    uploadError,
    mimeType: baseMime(mimeType),
    sizeBytes: blob.size,
    durationSec,
    sha256,
    spokenCode,
    gpsArea: gpsArea || null,
    recordedAt: serverTimestamp(), // server time, not the phone clock
    source, // 'in-app' | 'upload'
    verified: source === 'in-app',
    analysis: analysis || null,
    status: 'draft', // draft -> submitted
    decision: null, // { status: 'approved'|'rejected', reason, at, by }
  })
  return ref.id
}

export async function myClips(uid) {
  const q = query(collection(db, 'clips'), where('uid', '==', uid), orderBy('recordedAt', 'desc'))
  return (await getDocs(q)).docs.map((d) => ({ docId: d.id, ...d.data() }))
}

export async function submitAll(clips) {
  await Promise.all(clips.filter((c) => c.status === 'draft').map((c) => updateDoc(doc(db, 'clips', c.docId), { status: 'submitted' })))
}

// Assessor side
export async function allSubmittedClips() {
  const q = query(collection(db, 'clips'), where('status', '==', 'submitted'))
  return (await getDocs(q)).docs.map((d) => ({ docId: d.id, ...d.data() }))
}

/**
 * Assessor decision for one item (criterion) of a clip. Pass null to undo.
 * Criterion ids contain dots, so the whole decision map is rewritten in a transaction
 * rather than with a dotted field path. The rules let the assessor write only `decision`.
 */
export async function decideItem(clip, criterionId, item, assessorUid) {
  const ref = doc(db, 'clips', clip.docId)
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Clip not found')
    const data = snap.data()
    const prev = data.decision?.items ? { ...data.decision.items } : {}
    if (item) prev[criterionId] = { ...item, at: new Date().toISOString(), by: assessorUid }
    else delete prev[criterionId]
    const decision = {
      items: prev,
      status: rollup({ ...data, docId: clip.docId }, prev),
      at: new Date().toISOString(),
      by: assessorUid,
    }
    tx.update(ref, { decision })
    return decision
  })
}

/** Clips for one worker that are in the assessor queue (portfolio export). */
export async function submittedClipsFor(uid) {
  const q = query(collection(db, 'clips'), where('uid', '==', uid), where('status', '==', 'submitted'))
  return (await getDocs(q)).docs.map((d) => ({ docId: d.id, ...d.data() }))
}
