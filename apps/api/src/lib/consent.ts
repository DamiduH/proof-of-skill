import { CONSENT_VERSION } from '@pos/shared'
import { ApiFailure } from './errors.ts'
import type { Deps } from '../ports.ts'

/** Call before taking anything new from a worker: details, documents, a test, a booking or a clip. Off until CONSENT_ENFORCE is on. */
export async function requireConsent({ config, store }: Deps, uid: string): Promise<void> {
  if (config.consentEnforce && !(await store.hasConsent(uid, CONSENT_VERSION))) {
    throw new ApiFailure(403, 'consent_needed', 'Please read and accept how we use your information first. Reload the page to see it.')
  }
}
