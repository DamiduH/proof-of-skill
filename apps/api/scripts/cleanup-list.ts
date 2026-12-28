// Lists what the automatic cleanup would delete (src/lib/cleanup.ts). Only reads: it never deletes anything.
//   npm run cleanup:list -w apps/api                 what is due today
//   npm run cleanup:list -w apps/api -- --days 0     as if every result's time were up
import { AUTO_DELETE_ON, RETENTION_DAYS } from '@pos/shared'
import { loadEnv, parseServiceAccount } from '../src/env.ts'
import { planCleanup } from '../src/lib/cleanup.ts'
import { firestoreStore, initFirebase } from '../src/services/firebase.ts'
import { privateFiles } from '../src/services/private-files.ts'
import { firestoreRplStore } from '../src/services/rpl-store.ts'
import { supabaseStorage } from '../src/services/storage.ts'

const at = process.argv.indexOf('--days')
const days = at < 0 ? RETENTION_DAYS : Number(process.argv[at + 1])
if (!Number.isInteger(days) || days < 0) throw new Error('--days needs a whole number, 0 or more')

const env = loadEnv()
const firebase = initFirebase(parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT))
const bucket = { url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY }
const plans = await planCleanup(
  {
    store: firestoreStore(firebase),
    rpl: firestoreRplStore(firebase),
    storage: supabaseStorage({ ...bucket, bucket: env.SUPABASE_BUCKET }),
    privateFiles: privateFiles({ ...bucket, bucket: env.SUPABASE_PRIVATE_BUCKET }),
    now: () => new Date(),
  },
  days,
)

for (const p of plans) {
  console.log(`\nWorker ${p.uid}, ${p.trade}, result on ${p.resultAt.slice(0, 10)}`)
  console.log(`  ${p.clips.length} clip(s) not approved, ${p.takes.length} recording attempt(s), ${p.attempts.length} knowledge test(s), documents: ${p.documents.join(', ') || 'none'}`)
  for (const path of p.clipFiles) console.log(`  ${env.SUPABASE_BUCKET}/${path}`)
  for (const path of p.privateFiles) console.log(`  ${env.SUPABASE_PRIVATE_BUCKET}/${path}`)
}
console.log(`\n${plans.length} worker(s) with something older than ${days} days. Nothing was deleted. Automatic deletion is ${AUTO_DELETE_ON ? 'ON' : 'off'}.`)
