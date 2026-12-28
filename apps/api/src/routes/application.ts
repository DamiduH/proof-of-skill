// Onboarding. Personal details stay in Firestore and private storage; nothing here calls Gemini.
//   GET  /v1/application                                the worker's own details, route and documents
//   POST /v1/application                                save the details; the server works out the route
//   POST /v1/application/documents/:type/upload-url     one-time URL for a document photo (JPEG)
//   POST /v1/application/documents/:type/confirm        check the stored photo and add it
import { Hono } from 'hono'
import { z } from 'zod'
import {
  birthDateFromNic,
  CHECKLISTS,
  DISTRICTS,
  DOCUMENT_TYPES,
  findRoute,
  HELD_LEVELS,
  MAX_DOCUMENT_BYTES,
  normaliseNic,
  WORK_TYPES,
  type ApplicationResponse,
  type DocumentType,
} from '@pos/shared'
import type { AppEnv } from '../app.ts'
import { requireConsent } from '../lib/consent.ts'
import { ApiFailure, readBody } from '../lib/errors.ts'
import type { Application, StoredReview } from '../ports-rpl.ts'

const realDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s)
}

const Details = z.object({
  language: z.enum(['en', 'si', 'ta']),
  trade: z.string().refine((t) => Object.hasOwn(CHECKLISTS, t), 'unknown trade'),
  fullName: z.string().trim().min(2).max(120),
  nic: z
    .string()
    .max(20)
    .transform(normaliseNic)
    .refine((n) => birthDateFromNic(n) !== null, 'not a valid NIC number'),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(realDate, 'not a real date'),
  address: z.string().trim().min(5).max(300),
  district: z.enum(DISTRICTS),
  workType: z.enum(WORK_TYPES),
  yearsExperience: z.number().min(0).max(60),
  startYear: z.number().int().min(1950),
  heldLevel: z.literal([...HELD_LEVELS]),
})
const Upload = z.object({ sizeBytes: z.number().int().positive() })

/** Everything but the storage paths and who reviewed it. */
export const applicationView = (a: Application | null): ApplicationResponse => {
  if (!a) return { application: null }
  const { uid: _uid, pending: _pending, updatedAt: _updatedAt, portfolio: _portfolio, face: _face, pendingFace: _pendingFace, documents, ...details } = a
  const shown = Object.fromEntries(Object.entries(documents).map(([type, d]) => [type, { uploadedAt: d.uploadedAt, ...(d.review ? { review: withoutReviewer(d.review) } : {}) }]))
  return { application: { ...details, documents: shown } }
}

export function withoutReviewer<T>({ by: _by, ...review }: StoredReview<T>): T {
  return review as T
}

/** What an officer compares with the documents. Changing any of it means they have to look again. */
const CHECKED = ['trade', 'fullName', 'nic', 'birthDate', 'address', 'district', 'workType', 'yearsExperience', 'startYear', 'heldLevel'] as const
function keepReviews(current: Application | null, body: z.infer<typeof Details>): Application['documents'] {
  if (!current || CHECKED.every((k) => current[k] === body[k])) return current?.documents ?? {}
  // A decision on a photo that has been deleted can't be looked at again, so that document is asked for again.
  return Object.fromEntries(Object.entries(current.documents).filter(([, d]) => d.path).map(([type, { review: _review, ...d }]) => [type, d]))
}

export const applicationRoutes = new Hono<AppEnv>()

applicationRoutes.get('/', async (c) => c.json(applicationView(await c.get('deps').rpl.getApplication(c.get('user').uid))))

applicationRoutes.post('/', async (c) => {
  const { rpl, now } = c.get('deps')
  const { uid } = c.get('user')
  const body = await readBody(c.req, Details)
  await requireConsent(c.get('deps'), uid)
  const route = findRoute(body, now())
  if (route.age < 0 || body.startYear > now().getFullYear() || body.yearsExperience >= route.age) {
    throw new ApiFailure(400, 'dates_wrong', 'Check your date of birth and years of work.')
  }
  const saved = await rpl.changeApplication(uid, (current) => ({
    ...body,
    uid,
    route,
    updatedAt: now().toISOString(),
    documents: keepReviews(current, body),
    ...(current?.portfolio ? { portfolio: current.portfolio } : {}),
    ...(current?.face ? { face: current.face } : {}),
    pending: current?.pending ?? {},
  }))
  return c.json(applicationView(saved))
})

applicationRoutes.post('/documents/:type/upload-url', async (c) => {
  const { rpl, privateFiles, newId } = c.get('deps')
  const { uid } = c.get('user')
  const type = documentType(c.req.param('type'))
  const { sizeBytes } = await readBody(c.req, Upload)
  await requireConsent(c.get('deps'), uid)
  if (sizeBytes > MAX_DOCUMENT_BYTES) throw new ApiFailure(413, 'too_large', 'This photo is too large.')
  const path = `documents/${uid}/${type}-${newId()}.jpg`
  await rpl.changeApplication(uid, (current) => {
    const a = joined(current)
    return { ...a, pending: { ...a.pending, [type]: path } }
  })
  return c.json({ uploadUrl: await privateFiles.createUploadUrl(path) })
})

applicationRoutes.post('/documents/:type/confirm', async (c) => {
  const { rpl, privateFiles, now } = c.get('deps')
  const { uid } = c.get('user')
  const type = documentType(c.req.param('type'))
  const path = joined(await rpl.getApplication(uid)).pending[type]
  const bytes = path ? await privateFiles.download(path) : null
  if (!path || !bytes) throw new ApiFailure(409, 'not_uploaded', 'The photo has not arrived yet. Please try again.')
  if (!isPlainJpeg(bytes)) {
    await privateFiles.remove(path)
    throw new ApiFailure(415, 'unsupported_type', 'This is not a photo we can keep. Please take it again in the app.')
  }

  let replaced: (string | null | undefined)[] = []
  const saved = await rpl.changeApplication(uid, (current) => {
    const a = joined(current)
    if (a.pending[type] !== path) throw new ApiFailure(409, 'photo_replaced', 'A newer photo was sent. Please try again.')
    replaced = [a.documents[type]?.path]
    const { [type]: _done, ...pending } = a.pending
    const { face, pendingFace, ...rest } = a
    // A face cropped from the old NIC photo goes with it.
    if (type === 'nic') replaced.push(face?.path)
    const kept = type === 'nic' ? rest : { ...rest, ...(face ? { face } : {}), ...(pendingFace ? { pendingFace } : {}) }
    return { ...kept, pending, documents: { ...a.documents, [type]: { path, uploadedAt: now().toISOString() } } }
  })
  // The old photo is no longer needed, so don't keep it. The new one is saved even if this fails.
  for (const old of replaced) if (old) await privateFiles.remove(old).catch((err) => console.error('old document not deleted', err))
  return c.json(applicationView(saved))
})

function documentType(value: string): DocumentType {
  const type = DOCUMENT_TYPES.find((t) => t === value)
  if (!type) throw new ApiFailure(404, 'unknown_document', 'No such document type.')
  return type
}

function joined(a: Application | null): Application {
  if (!a) throw new ApiFailure(409, 'join_first', 'Fill in your details first.')
  return a
}

/** A JPEG with no EXIF block, which could hold the place it was taken. The app strips it; this makes sure. */
export function isPlainJpeg(bytes: Uint8Array): boolean {
  if (bytes.byteLength > MAX_DOCUMENT_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return false
  return !Buffer.from(bytes.buffer, bytes.byteOffset, Math.min(bytes.byteLength, 128 * 1024)).includes('Exif\0\0')
}
