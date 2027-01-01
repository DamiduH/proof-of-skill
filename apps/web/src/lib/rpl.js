// Onboarding and the knowledge test, through the API. Personal details and documents go to the API
// and private storage only: never to Firestore from here, and never to Gemini.
import { MAX_DOCUMENT_BYTES } from '@pos/shared'
import { api, ApiError, apiAudio, publicApi } from './api'
import { baseMime } from './recorder'

const post = (path, body = {}) => api(path, { method: 'POST', body })

async function put(url, blob, type) {
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': type, 'x-upsert': 'false' }, body: blob }).catch(() => null)
  if (!res?.ok) throw new ApiError(0, 'upload_failed', 'Upload failed. Check your connection and try again.')
}

/** Final assessment times are shown in Sri Lanka time wherever the page is opened. */
const inColombo = (options) => (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', ...options })
const englishDay = inColombo({ weekday: 'long', day: 'numeric', month: 'long' })
const englishTime = inColombo({ hour: 'numeric', minute: '2-digit', hour12: true })
const HALF_DAY = { si: { am: 'පෙ.ව.', pm: 'ප.ව.' }, ta: { am: 'மு.ப.', pm: 'பி.ப.' } }
export function slotTime(iso, lang) {
  const [clock, half] = englishTime(iso).split(/\s/)
  return HALF_DAY[lang] ? `${HALF_DAY[lang][half.toLowerCase()]} ${clock}` : `${clock} ${half}`
}

/** Written out here because many browsers have no Sinhala or Tamil dates and fall back to English. Sunday and January first. */
const DAYS = {
  si: ['ඉරිදා', 'සඳුදා', 'අඟහරුවාදා', 'බදාදා', 'බ්‍රහස්පතින්දා', 'සිකුරාදා', 'සෙනසුරාදා'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'],
}
const MONTHS = {
  si: ['ජනවාරි', 'පෙබරවාරි', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝස්තු', 'සැප්තැම්බර්', 'ඔක්තෝබර්', 'නොවැම්බර්', 'දෙසැම්බර්'],
  ta: ['ஜனவரி', 'பெப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டெம்பர்', 'ஒக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
}
const COLOMBO_MS = 5.5 * 3600_000 // no daylight saving
export function slotDay(iso, lang) {
  if (!DAYS[lang]) return englishDay(iso)
  const d = new Date(new Date(iso).getTime() + COLOMBO_MS)
  return `${DAYS[lang][d.getUTCDay()]}, ${MONTHS[lang][d.getUTCMonth()]} ${d.getUTCDate()}`
}

/** "28 Dec", with the month written out in Sinhala and Tamil. In the reader's own time zone. */
export function shortDay(ms, lang) {
  const d = new Date(ms)
  return MONTHS[lang] ? `${MONTHS[lang][d.getMonth()]} ${d.getDate()}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** "1 March 1985" from YYYY-MM-DD. A calendar date, so no time zone moves it. */
export function dateOnly(ymd, lang) {
  const [year, month, day] = ymd.split('-').map(Number)
  return MONTHS[lang]
    ? `${year} ${MONTHS[lang][month - 1]} ${day}`
    : new Date(ymd).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
}

export const getApplication = async () => (await api('/application')).application
export const saveApplication = async (details) => (await post('/application', details)).application

/** Longest side of a stored document photo: small text stays readable and the file stays near 500 KB. */
const MAX_SIDE = 2000

/** Draws the photo again as a plain JPEG, which leaves out the place and phone details cameras add. */
async function plainJpeg(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new ApiError(0, 'bad_photo', 'We could not open this photo. Please take it again.')
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob || blob.size > MAX_DOCUMENT_BYTES) throw new ApiError(0, 'too_large', 'This photo is too large. Please take it again.')
  return blob
}

export async function sendDocument(type, file) {
  const blob = await plainJpeg(file)
  const { uploadUrl } = await post(`/application/documents/${type}/upload-url`, { sizeBytes: blob.size })
  await put(uploadUrl, blob, 'image/jpeg')
  return (await post(`/application/documents/${type}/confirm`)).application
}

export const latestResult = async () => (await api('/knowledge/result')).result

/** The TVEC officer's calls. Links come as { url, expiresInSec } and stop working after a few minutes. The page takes this as a prop, so /preview can pass sample applications. */
const forWorker = (uid, path = '') => `/officer/applications/${encodeURIComponent(uid)}${path}`
export const officerClient = {
  list: async () => (await api('/officer/applications')).applications,
  get: (uid) => api(forWorker(uid)),
  documentLink: (uid, type) => api(forWorker(uid, `/documents/${type}/view`)),
  async saveFace(uid, blob) {
    const { uploadUrl } = await post(forWorker(uid, '/face/upload-url'), { sizeBytes: blob.size })
    await put(uploadUrl, blob, 'image/jpeg')
    return post(forWorker(uid, '/face/confirm'))
  },
  recordingLink: (uid, id) => api(forWorker(uid, `/test/${id}/recording`)),
  answerLink: (uid, id, n) => api(forWorker(uid, `/test/${id}/answers/${n}`)),
  decideDocument: (uid, type, body) => post(forWorker(uid, `/documents/${type}/decision`), body),
  decideTest: (uid, id, body) => post(forWorker(uid, `/test/${id}/decision`), body),
}

/** Assessors check the knowledge test's answers before the officer decides. */
export const testsClient = {
  list: async () => (await api('/tests')).tests,
  get: (uid) => api(`/tests/${encodeURIComponent(uid)}`),
  answerLink: (uid, id, n) => api(`/tests/${encodeURIComponent(uid)}/${id}/answers/${n}`),
  check: (uid, id, body) => post(`/tests/${encodeURIComponent(uid)}/${id}/check`, body),
}

/** The final assessment: the worker's side, the assessors' side, and the portfolio approval that opens it. */
export const finalClient = { get: () => api('/final'), book: (slot) => post('/final/book', { slot }) }
export const finalsClient = {
  list: async () => (await api('/finals')).finals,
  get: (id) => api(`/finals/${encodeURIComponent(id)}`),
  join: (id) => post(`/finals/${encodeURIComponent(id)}/join`),
  faceUrl: async (id) => (await api(`/finals/${encodeURIComponent(id)}/face`)).url,
  send: (id, marks) => post(`/finals/${encodeURIComponent(id)}/sheet`, { marks }),
}
export const portfolioClient = {
  get: (uid) => api(`/portfolios/${encodeURIComponent(uid)}`),
  decide: (uid, approved) => post(`/portfolios/${encodeURIComponent(uid)}/decision`, { approved }),
}
export const getCertificate = (code) => publicApi(`/certificates/${encodeURIComponent(code)}`)

/** The knowledge test's calls. The page takes this as a prop, so /preview can pass sample answers. */
export const testClient = {
  start: () => post('/knowledge/attempts'),
  open: (id, n) => post(`/knowledge/attempts/${id}/questions/${n}/open`),
  audio: (id, n) => apiAudio(`/knowledge/attempts/${id}/questions/${n}/audio`),
  async answer(id, n, blob) {
    const mimeType = baseMime(blob.type)
    const { uploadUrl } = await post(`/knowledge/attempts/${id}/questions/${n}/upload-url`, { sizeBytes: blob.size, mimeType })
    await put(uploadUrl, blob, mimeType)
    return post(`/knowledge/attempts/${id}/questions/${n}/transcribe`)
  },
  transcribe: (id, n) => post(`/knowledge/attempts/${id}/questions/${n}/transcribe`),
  confirm: (id, n) => post(`/knowledge/attempts/${id}/questions/${n}/confirm`),
  flag: (id, type, seconds) => post(`/knowledge/attempts/${id}/flags`, { type, seconds }),
  async saveRecording(id, blob) {
    const mimeType = baseMime(blob.type)
    const { uploadUrl } = await post(`/knowledge/attempts/${id}/recording-url`, { sizeBytes: blob.size, mimeType })
    await put(uploadUrl, blob, mimeType)
  },
  finish: (id) => post(`/knowledge/attempts/${id}/finish`),
  leave: (id) => post(`/knowledge/attempts/${id}/leave`),
}
