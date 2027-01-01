// Entry point: `node src/server.ts` (Node 22.18+ runs TypeScript directly, no build step).
import { randomUUID } from 'node:crypto'
import { serve } from '@hono/node-server'
import { AUTO_DELETE_ON } from '@pos/shared'
import { createApp } from './app.ts'
import { loadEnv, parseServiceAccount } from './env.ts'
import { cleanUp, planCleanup } from './lib/cleanup.ts'
import type { Deps } from './ports.ts'
import { firestoreAccessLog } from './services/access-log.ts'
import { firebaseAuthService, firestoreStore, initFirebase } from './services/firebase.ts'
import { geminiService } from './services/gemini.ts'
import { privateFiles } from './services/private-files.ts'
import { firestoreRplStore } from './services/rpl-store.ts'
import { supabaseStorage } from './services/storage.ts'

const env = loadEnv()
const firebase = initFirebase(parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT))

const deps: Deps = {
  auth: firebaseAuthService(firebase),
  store: firestoreStore(firebase),
  storage: supabaseStorage({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY, bucket: env.SUPABASE_BUCKET }),
  gemini: geminiService({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, fallbackModel: env.GEMINI_FALLBACK_MODEL, ttsModel: env.GEMINI_TTS_MODEL, roar: env.ROAR_API_KEY ? { apiKey: env.ROAR_API_KEY, baseUrl: env.ROAR_BASE_URL, model: env.ROAR_MODEL } : null, useSample: env.USE_SAMPLE_ANALYSIS }),
  rpl: firestoreRplStore(firebase),
  privateFiles: privateFiles({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY, bucket: env.SUPABASE_PRIVATE_BUCKET }),
  accessLog: firestoreAccessLog(firebase),
  now: () => new Date(),
  newId: randomUUID,
  config: {
    allowedOrigins: env.ALLOWED_ORIGINS,
    appCheckEnforce: env.APP_CHECK_ENFORCE,
    consentEnforce: env.CONSENT_ENFORCE,
    adminEmails: env.ADMIN_EMAILS,
    takesPerHour: env.TAKES_PER_HOUR,
    playbackTtlSeconds: env.PLAYBACK_URL_TTL_SECONDS,
    testsPerDay: env.KNOWLEDGE_TESTS_PER_DAY,
  },
}

const app = createApp(deps, { log: true })

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`bluetick API on :${info.port} (Gemini ${env.USE_SAMPLE_ANALYSIS ? 'sample mode' : env.GEMINI_MODEL})`)
})

// The free server sleeps when nobody uses it, so this runs each time it wakes and once a day after that.
if (AUTO_DELETE_ON) {
  const run = async () => {
    const plans = await planCleanup(deps)
    for (const plan of plans) await cleanUp(deps, plan).catch((err) => console.error('cleanup failed, trying again next time', plan.uid, err))
    console.log(`cleanup: ${plans.length} worker(s) had something to delete`)
  }
  const safely = () => void run().catch((err) => console.error('cleanup failed', err))
  safely()
  setInterval(safely, 24 * 3600_000).unref()
}

// Render sends SIGTERM on deploy; let in-flight Gemini calls finish.
process.on('SIGTERM', () => server.close(() => process.exit(0)))
