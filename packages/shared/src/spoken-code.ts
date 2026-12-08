// 4-digit code the worker says aloud on camera. Avoids easy-to-mishear repeats.
// Issued by the API when it is configured; the web app falls back to the same function.
export function makeSpokenCode(random: (n: number) => Uint32Array = randomValues): string {
  const digits = [...random(4)].map((x) => x % 10)
  for (let i = 1; i < digits.length; i++) if (digits[i] === digits[i - 1]) digits[i] = (digits[i]! + 3) % 10
  return digits.join('')
}

function randomValues(n: number) {
  return globalThis.crypto.getRandomValues(new Uint32Array(n))
}
