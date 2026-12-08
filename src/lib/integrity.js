// Evidence integrity helpers. Wording matters: the hash shows a clip is
// "unchanged since recorded in the app". It never proves a clip is real.

export async function sha256Hex(blob) {
  const buf = await blob.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buf)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// 4-digit code the worker says aloud on camera. Avoids easy-to-mishear repeats.
export function makeSpokenCode() {
  const n = new Uint32Array(4)
  crypto.getRandomValues(n)
  let digits = [...n].map((x) => x % 10)
  for (let i = 1; i < digits.length; i++) if (digits[i] === digits[i - 1]) digits[i] = (digits[i] + 3) % 10
  return digits.join('')
}

// Coarse location only. 0.01 deg is about 1.1 km in Sri Lanka.
// TODO (Antigravity): replace label with DS division lookup from HDX admin level 3 boundaries.
export function getCoarseLocation(timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100) / 100
        const lng = Math.round(pos.coords.longitude * 100) / 100
        resolve({ lat, lng, precision: '~1 km', label: `Area near ${lat.toFixed(2)}, ${lng.toFixed(2)}` })
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    )
  })
}

// WhatsApp, Facebook, Instagram and other in-app browsers often block the camera.
export function inAppBrowser() {
  const ua = navigator.userAgent || ''
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|TikTok/i.test(ua)) return true
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return true // Android WebView
  return false
}

export function cameraSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.isSecureContext)
}

// Hidden developer upload switch: open the app with ?dev=1 once (or ?dev=0 to turn off).
export function devUploadEnabled() {
  const p = new URLSearchParams(location.search).get('dev')
  if (p === '1') localStorage.setItem('pos.devUpload', '1')
  if (p === '0') localStorage.removeItem('pos.devUpload')
  return localStorage.getItem('pos.devUpload') === '1'
}
