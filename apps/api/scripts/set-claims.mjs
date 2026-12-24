// Sets Firebase custom claims from your laptop (Cloud Functions would need Blaze).
//
// With the API deployed you rarely need this: admins can call POST /v1/admin/assessors, and
// Supabase is only reached by the API. It is still needed for the browser-only fallback
// (no VITE_API_URL), where Supabase must see role=authenticated on every Firebase token.
//
//   Key: Firebase console > Project settings > Service accounts > Generate new private key.
//   Either put it in apps/api/.env as FIREBASE_SERVICE_ACCOUNT, or save it as
//   apps/api/scripts/service-account.json (git-ignored). Never commit it.
//
//   npm run claims -w apps/api                              -> every user gets role=authenticated
//   npm run claims -w apps/api -- --assessor <email>        -> that user also gets app_role=assessor
//   npm run claims -w apps/api -- --officer <email>         -> that user also gets tvec_officer=true
//   npm run claims -w apps/api -- --watch                   -> re-run every 30 s (testing)
//
// After claims change, the app must refresh the ID token (it calls getIdToken(true) on sign-in).

import { readFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT
const keyText = fromEnv
  ? fromEnv.trim().startsWith('{') ? fromEnv : Buffer.from(fromEnv, 'base64').toString('utf8')
  : readFileSync(new URL('./service-account.json', import.meta.url), 'utf8')
initializeApp({ credential: cert(JSON.parse(keyText)) })
const auth = getAuth()

const args = process.argv.slice(2)
const assessorEmail = args.includes('--assessor') ? args[args.indexOf('--assessor') + 1] : null
const officerEmail = args.includes('--officer') ? args[args.indexOf('--officer') + 1] : null

async function setAll() {
  let pageToken
  let changed = 0
  do {
    const page = await auth.listUsers(1000, pageToken)
    for (const user of page.users) {
      const claims = user.customClaims || {}
      if (claims.role !== 'authenticated') {
        await auth.setCustomUserClaims(user.uid, { ...claims, role: 'authenticated' })
        changed++
        console.log(`role=authenticated -> ${user.email || user.uid}`)
      }
    }
    pageToken = page.pageToken
  } while (pageToken)
  return changed
}

async function makeAssessor(email) {
  const user = await auth.getUserByEmail(email)
  const claims = user.customClaims || {}
  await auth.setCustomUserClaims(user.uid, { ...claims, role: 'authenticated', app_role: 'assessor' })
  console.log(`app_role=assessor -> ${email}`)
}

async function makeOfficer(email) {
  const user = await auth.getUserByEmail(email)
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), role: 'authenticated', tvec_officer: true })
  console.log(`tvec_officer -> ${email}`)
}

if (officerEmail) {
  await makeOfficer(officerEmail)
} else if (assessorEmail) {
  await makeAssessor(assessorEmail)
} else if (args.includes('--watch')) {
  console.log('Watching for new users every 30 s. Ctrl+C to stop.')
  for (;;) {
    try { await setAll() } catch (e) { console.error(e.message) }
    await new Promise((r) => setTimeout(r, 30_000))
  }
} else {
  const n = await setAll()
  console.log(`Done. ${n} user(s) updated.`)
}
