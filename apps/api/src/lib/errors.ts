import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'

/** An error the client is meant to see: HTTP status, stable code, plain-language message. */
export class ApiFailure extends Error {
  status: ContentfulStatusCode
  code: string
  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** Parse a JSON body with a zod schema, or fail with 400 and the first problem. */
export async function readBody<S extends z.ZodType>(req: { json(): Promise<unknown> }, schema: S): Promise<z.infer<S>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new ApiFailure(400, 'bad_request', 'Body must be JSON.')
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const i = parsed.error.issues[0]
    throw new ApiFailure(400, 'bad_request', `${i?.path.join('.') || 'body'}: ${i?.message}`)
  }
  return parsed.data
}
