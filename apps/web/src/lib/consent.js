// The worker's agreement to the consent text, one document per version of it.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { CONSENT_VERSION } from '@pos/shared/consent'
import { db } from './firebase'

const consentDoc = (uid) => doc(db, 'users', uid, 'consents', CONSENT_VERSION)

/** Has this worker agreed to the text we show today? */
export async function hasConsent(uid) {
  return (await getDoc(consentDoc(uid))).exists()
}

export async function saveConsent(uid, language) {
  try {
    await setDoc(consentDoc(uid), { version: CONSENT_VERSION, language, agreedAt: serverTimestamp() })
  } catch (e) {
    // The rules allow one write only. If an earlier answer is already there, that one counts.
    if (!(await hasConsent(uid).catch(() => false))) throw e
  }
}
