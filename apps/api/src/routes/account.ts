// POST /v1/account/delete {confirm: true}: the signed-in worker deletes their account and everything kept
// about it. Can't be undone. Works without agreeing to the consent text, so someone who says no can still leave.
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import { eraseAccount } from '../lib/erase.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'

const Delete = z.object({ confirm: z.literal(true) })

export const accountRoutes = new Hono<AppEnv>()

accountRoutes.post('/delete', async (c) => {
  const user = c.get('user')
  await readBody(c.req, Delete)
  // Workers' decisions and open finals depend on these accounts, so the team removes the role first.
  if (user.assessor || user.officer) {
    throw new ApiFailure(409, 'staff_account', 'Assessor and officer accounts can’t be deleted here. Ask the bluetick team.')
  }
  try {
    await eraseAccount(c.get('deps'), user.uid)
  } catch (err) {
    console.error('deleting an account failed', user.uid, err)
    throw new ApiFailure(502, 'delete_failed', 'We could not delete everything. Please try again.')
  }
  return c.json({ deleted: true })
})
