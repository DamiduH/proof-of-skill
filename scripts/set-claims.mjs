// Sets Firebase custom claims so Supabase accepts Firebase ID tokens.
// Runs on your laptop with a service account key (Cloud Functions would need Blaze).
//
//   cd scripts && npm install
//   Download key: Firebase console > Project settings > Service accounts > Generate new private key
//   Save it as scripts/service-account.json (git-ignored). Never commit it.
//
//   node set-claims.mjs                       -> every user gets role=authenticated
//   node set-claims.mjs --assessor <email>    -> that user also gets app_role=assessor
//   node set-claims.mjs --watch               -> re-run every 30 s (handy during the demo/testing)
//
// After claims change, the app must refresh the ID token (it calls getIdToken(true) on sign-in).

import { readFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const keyPath = new URL('./service-account.json', import.meta.url)
initializeApp({ credential: cert(JSON.parse(readFileSync(keyPath, 'utf8'))) })
const auth = getAuth()

const args = process.argv.slice(2)
const assessorEmail = args.includes('--assessor') ? args[args.indexOf('--assessor') + 1] : null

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

if (assessorEmail) {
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
