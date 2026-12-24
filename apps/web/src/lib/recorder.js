// In-page recording with MediaRecorder. No file picker: Android's picker
// would let people choose gallery videos.

import { MAX_SECONDS, MAX_INLINE_BYTES, baseMime, extFor } from '@pos/shared/limits'

// MAX_INLINE_BYTES: base64 adds ~33%; the Gemini request cap is 20 MB. Shared with the API.
export { MAX_SECONDS, MAX_INLINE_BYTES, baseMime, extFor }
export const VIDEO_BPS = 500_000 // ~8 MB for 2 minutes
export const AUDIO_BPS = 32_000

// Chrome on Android records WebM; Safari on iPhone records MP4.
const CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
]

// The knowledge test's answers: Chrome gives WebM, Safari MP4. Gemini reads both.
export const AUDIO_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']

export function pickMimeType(candidates = CANDIDATES) {
  if (!window.MediaRecorder) return null
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || ''
}


export async function openCamera(facingMode = 'environment') {
  return navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 24, max: 30 },
    },
    audio: { echoCancellation: true, noiseSuppression: true },
  })
}

export function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop())
}

// Returns a controller: { stop(), done: Promise<{blob, mimeType, durationSec}> }
export function startRecording(stream, { onTick, maxSeconds = MAX_SECONDS, candidates = CANDIDATES, videoBps = VIDEO_BPS } = {}) {
  const mimeType = pickMimeType(candidates)
  const rec = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: videoBps,
    audioBitsPerSecond: AUDIO_BPS,
  })
  const chunks = []
  const started = performance.now()
  let timer

  const done = new Promise((resolve, reject) => {
    rec.ondataavailable = (e) => e.data?.size && chunks.push(e.data)
    rec.onerror = (e) => reject(e.error || new Error('Recording failed'))
    rec.onstop = () => {
      clearInterval(timer)
      const type = rec.mimeType || mimeType || 'video/webm'
      resolve({
        blob: new Blob(chunks, { type }),
        mimeType: type,
        durationSec: Math.round((performance.now() - started) / 1000),
      })
    }
  })

  rec.start(1000)
  timer = setInterval(() => {
    const s = Math.floor((performance.now() - started) / 1000)
    onTick?.(s)
    if (s >= maxSeconds && rec.state === 'recording') rec.stop()
  }, 250)

  return { stop: () => rec.state === 'recording' && rec.stop(), done }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}
