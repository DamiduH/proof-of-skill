// The final assessment: when it can be booked, what to have ready, and how two assessors' marks
// become a result. Fixed rules, no AI. A simulation: TVEC's real final is in person.
import type { Localized } from './types.ts'

export type UnitMark = 'competent' | 'not-yet'
export type Marks = Record<string, UnitMark>
export const FINAL_ASSESSORS = 2

/** Units the two assessors marked differently, in the first sheet's order. */
export const differingUnits = (a: Marks, b: Marks): string[] => Object.keys(a).filter((u) => a[u] !== b[u])

/** Sri Lanka time, which has no daylight saving. */
const COLOMBO_OFFSET_MS = 5.5 * 3600_000
const SLOT_HOURS = [9, 11, 14]
const SLOT_DAYS = 5

/** Start times a worker can pick: the next five weekdays after today, Sri Lanka time. ISO strings. */
export function finalSlots(now: Date): string[] {
  const local = new Date(now.getTime() + COLOMBO_OFFSET_MS)
  const out: string[] = []
  for (let d = 1; out.length < SLOT_DAYS * SLOT_HOURS.length; d++) {
    const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d)
    if ([0, 6].includes(new Date(midnight).getUTCDay())) continue
    for (const h of SLOT_HOURS) out.push(new Date(midnight + h * 3600_000 - COLOMBO_OFFSET_MS).toISOString())
  }
  return out
}

/** What the worker has ready for the call. Team draft: needs a tradesperson's and a native speaker's check. */
export const FINAL_MATERIALS: Record<string, Localized[]> = {
  electrician: [
    { en: 'Safety shoes, insulated gloves and eye protection', si: 'ආරක්ෂිත සපත්තු, පරිවරණය කළ අත්වැසුම් සහ ඇස් ආවරණ', ta: 'பாதுகாப்புக் காலணி, மின்காப்புக் கையுறை, கண் பாதுகாப்பு' },
    { en: 'Your insulated hand tools', si: 'ඔබේ පරිවරණය කළ අත් මෙවලම්', ta: 'உங்கள் மின்காப்பிடப்பட்ட கைக்கருவிகள்' },
    { en: 'A multimeter and an insulation tester', si: 'මල්ටිමීටරයක් සහ insulation tester එකක්', ta: 'மல்டிமீட்டர், insulation tester' },
    { en: 'A practice board with an MCB, an RCD, a switch and a lamp', si: 'MCB, RCD, ස්විචයක් සහ බල්බයක් සහිත පුහුණු පුවරුවක්', ta: 'MCB, RCD, சுவிட்ச், விளக்கு உள்ள பயிற்சிப் பலகை' },
    { en: 'A place where the supply can be switched off', si: 'විදුලි සැපයුම විසන්ධි කළ හැකි ස්ථානයක්', ta: 'மின் விநியோகத்தைத் துண்டிக்கக்கூடிய இடம்' },
  ],
  cook: [
    { en: 'A clean uniform, apron and hair cover', si: 'පිරිසිදු නිල ඇඳුමක්, ඒප්‍රනයක් සහ හිස් ආවරණයක්', ta: 'சுத்தமான சீருடை, ஏப்ரன், தலைமுடி உறை' },
    { en: 'Your knives and two chopping boards', si: 'ඔබේ පිහි සහ කපන ලෑලි දෙකක්', ta: 'உங்கள் கத்திகள், இரண்டு வெட்டும் பலகைகள்' },
    { en: 'A food thermometer', si: 'ආහාර උෂ්ණත්වමානයක්', ta: 'உணவு வெப்பமானி' },
    { en: 'Ingredients for one soup or sauce and one main dish', si: 'සුප් එකකට හෝ සෝස් එකකට සහ ප්‍රධාන කෑමකට අවශ්‍ය ද්‍රව්‍ය', ta: 'ஒரு சூப் அல்லது சாஸ், ஒரு முக்கிய உணவுக்கான பொருட்கள்' },
    { en: 'A working stove and a sink', si: 'ක්‍රියාකාරී ලිපක් සහ සින්ක් එකක්', ta: 'வேலை செய்யும் அடுப்பு, கழுவு தொட்டி' },
  ],
}

/** Certificate codes: 12 letters and digits without the ones people mix up (0/O, 1/I/L, U/V). */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTWXYZ'
export const CERTIFICATE_CODE = new RegExp(`^[${CODE_ALPHABET}]{12}$`)
export const makeCertificateCode = (random: (max: number) => number): string =>
  Array.from({ length: 12 }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('')
