// The record of who opened a worker's files. Every link to a clip, photo or recording for an assessor or officer
// is made through openFile(), which writes the record first: if that fails, no link is given.
import { createHash } from 'node:crypto'
import type { AccessItem, PlaybackResponse } from '@pos/shared'
import type { AuthUser, Deps } from '../ports.ts'

interface Opened {
  /** The worker the file is about. */
  uid: string
  item: AccessItem
  /** Which clip, document, test or final, as the routes name it. */
  ref: string
}

/** Pages renew their link every few minutes, so one person, one thing and one hour make one record. */
export async function recordAccess({ accessLog, now }: Deps, user: AuthUser, role: 'assessor' | 'officer', opened: Opened): Promise<void> {
  if (user.uid === opened.uid) return // someone looking at their own files
  const at = now().toISOString()
  const key = [user.uid, role, opened.uid, opened.item, opened.ref, at.slice(0, 13)].join('|')
  await accessLog.record(createHash('sha256').update(key).digest('hex').slice(0, 32), { ...opened, by: user.uid, byEmail: user.email ?? null, role, at })
}

export async function openFile(deps: Deps, user: AuthUser, role: 'assessor' | 'officer', opened: Opened & { bucket: 'clips' | 'private'; path: string }): Promise<PlaybackResponse> {
  const { bucket, path, ...record } = opened
  await recordAccess(deps, user, role, record)
  const seconds = deps.config.playbackTtlSeconds
  const url = bucket === 'clips' ? await deps.storage.createPlaybackUrl(path, seconds) : await deps.privateFiles.createViewUrl(path, seconds)
  return { url, expiresInSec: seconds }
}
