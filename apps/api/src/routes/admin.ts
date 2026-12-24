// POST /v1/admin/assessors {email, assessor}: make or remove an assessor.
// Only emails in ADMIN_EMAILS may call it. Replaces running scripts/set-claims.mjs by hand.
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'

const SetOfficer = z.object({ email: z.email(), officer: z.boolean().default(true) })
const SetAssessor = z.object({ email: z.email(), assessor: z.boolean().default(true) })

export const adminRoutes = new Hono<AppEnv>()

adminRoutes.post('/assessors', async (c) => {
  const { auth, config } = c.get('deps')
  const user = c.get('user')
  const admins = config.adminEmails.map((e) => e.toLowerCase())
  if (!user.email || !admins.includes(user.email.toLowerCase())) {
    throw new ApiFailure(403, 'admin_only', 'Only project admins can change assessors.')
  }
  const body = await readBody(c.req, SetAssessor)
  try {
    const { uid } = await auth.setAssessor(body.email, body.assessor)
    return c.json({ uid, email: body.email, assessor: body.assessor })
  } catch (err) {
    if ((err as { code?: string }).code === 'auth/user-not-found') {
      throw new ApiFailure(404, 'user_not_found', 'That person has not signed in to the app yet.')
    }
    throw err
  }
})

// POST /v1/admin/officers {email, officer}: make or remove a TVEC officer (opens documents and test recordings).
adminRoutes.post('/officers', async (c) => {
  const { auth, config } = c.get('deps')
  const email = c.get('user').email?.toLowerCase()
  if (!email || !config.adminEmails.some((e) => e.toLowerCase() === email)) {
    throw new ApiFailure(403, 'admin_only', 'Only project admins can change officers.')
  }
  const body = await readBody(c.req, SetOfficer)
  try {
    const { uid } = await auth.setOfficer(body.email, body.officer)
    return c.json({ uid, email: body.email, officer: body.officer })
  } catch (err) {
    if ((err as { code?: string }).code === 'auth/user-not-found') {
      throw new ApiFailure(404, 'user_not_found', 'That person has not signed in to the app yet.')
    }
    throw err
  }
})
