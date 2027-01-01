// Deletes an account and everything kept about it, at the worker's own request. Every step can be repeated, and
// the sign-in account goes last, so if something fails the worker is still signed in and can try again.
import type { Deps } from '../ports.ts'

export async function eraseAccount({ auth, store, storage, rpl, privateFiles, accessLog }: Deps, uid: string): Promise<void> {
  const clipFiles = async () => (await storage.list(uid)).map((f) => f.path)
  const personalFiles = async () =>
    (await Promise.all(['documents', 'faces', 'knowledge'].map((folder) => privateFiles.list(`${folder}/${uid}`)))).flat().map((f) => f.path)

  // Storage doesn't report a file it could not delete, so look again before saying it is done.
  await storage.remove(await clipFiles())
  await privateFiles.remove(await personalFiles())
  if ((await clipFiles()).length || (await personalFiles()).length) throw new Error('some files are still in storage')

  // Read again after the files are gone, so records saved in between are found too.
  await store.deleteClips((await store.savedClipsFor(uid)).map((c) => c.docId))
  await store.deleteTakes((await store.takesFor(uid)).map((t) => t.id))
  await rpl.deleteAttempts((await rpl.attemptsFor(uid)).map((a) => a.id))
  await rpl.deleteFinals((await rpl.finalsFor(uid)).map((f) => f.id))
  await rpl.deleteApplication(uid)
  await accessLog.removeFor(uid)
  await store.deleteProfile(uid)
  await auth.deleteUser(uid)
}
