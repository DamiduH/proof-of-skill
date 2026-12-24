// "Your route": the NVQ level a worker can go for now, and the documents they need.
// Fixed rules from TVEC circulars, no AI. The web app shows the result; the API works it out again
// before saving, so a worker can't store a level they don't qualify for.
//
// NVQ Circular 02/2021: minimum age 21 for Level 4 and 18 for Level 3; the knowledge test comes
//   before a Level 4 application.
// NVQ Circular 02/2025: experience (4 years for Level 4, or 2 with a Level 2 or 3 certificate;
//   1.5 years for Level 3) and the proof accepted for each kind of worker.
// NVQ Circular 06/2023: returned migrants need original service letters from the overseas employer.
import type { Localized } from './types.ts'

export const WORK_TYPES = ['own-account', 'business-owner', 'contract', 'employee', 'returned'] as const
export type WorkType = (typeof WORK_TYPES)[number]
export const HELD_LEVELS = [0, 2, 3] as const
export type HeldLevel = (typeof HELD_LEVELS)[number]

export const DOCUMENT_TYPES = [
  'nic',
  'gn-certificate',
  'business-registration',
  'employer-letter',
  'epf-etf',
  'overseas-letters',
  'nvq-certificate',
] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export interface RouteInput {
  /** YYYY-MM-DD */
  birthDate: string
  workType: WorkType
  yearsExperience: number
  heldLevel: HeldLevel
}
export interface Route {
  /** The level to apply for now, or null when neither level is open yet. */
  level: 3 | 4 | null
  age: number
  /** Why this level, in one plain sentence. */
  reason: string
  /** What is missing for Level 4. Empty when the level is 4. */
  toLevel4: string[]
  documents: DocumentType[]
  needsKnowledgeTest: boolean
}

export const LEVEL_RULES = {
  4: { age: 21, years: 4, yearsWithCertificate: 2 },
  3: { age: 18, years: 1.5 },
} as const

const DOCUMENTS_FOR: Record<WorkType, DocumentType[]> = {
  'own-account': ['gn-certificate'],
  'business-owner': ['gn-certificate', 'business-registration'],
  contract: ['gn-certificate', 'employer-letter'],
  employee: ['employer-letter', 'epf-etf'],
  returned: ['overseas-letters'],
}

export const DOCUMENTS: Record<DocumentType, { title: Localized; hint: string }> = {
  nic: {
    title: { en: 'National Identity Card', si: 'ජාතික හැඳුනුම්පත', ta: 'தேசிய அடையாள அட்டை' },
    hint: 'The front, with your photo clear.',
  },
  'gn-certificate': {
    title: { en: 'Grama Niladhari certificate', si: 'ග්‍රාම නිලධාරී සහතිකය', ta: 'கிராம அலுவலர் சான்றிதழ்' },
    hint: 'It confirms your years of work and is countersigned at the Divisional Secretariat.',
  },
  'business-registration': {
    title: { en: 'Business registration', si: 'ව්‍යාපාර ලියාපදිංචි සහතිකය', ta: 'வணிகப் பதிவுச் சான்றிதழ்' },
    hint: 'The registration certificate for your business.',
  },
  'employer-letter': {
    title: { en: 'Employer letter', si: 'සේවා ලිපිය', ta: 'வேலை வழங்குநர் கடிதம்' },
    hint: 'It says what work you do and for how long.',
  },
  'epf-etf': {
    title: { en: 'EPF or ETF record', si: 'EPF හෝ ETF වාර්තාව', ta: 'EPF அல்லது ETF பதிவு' },
    hint: 'If your employer pays EPF or ETF for you.',
  },
  'overseas-letters': {
    title: { en: 'Overseas service letters', si: 'විදේශ සේවා ලිපි', ta: 'வெளிநாட்டு சேவைக் கடிதங்கள்' },
    hint: 'The original letters from your employer abroad.',
  },
  'nvq-certificate': {
    title: { en: 'Your NVQ certificate', si: 'ඔබේ NVQ සහතිකය', ta: 'உங்கள் NVQ சான்றிதழ்' },
    hint: 'The Level 2 or 3 certificate you already have.',
  },
}

/** Documents a worker can be without and still go on (they do not apply to everyone). */
export const OPTIONAL_DOCUMENTS: readonly DocumentType[] = ['epf-etf']

/** Full years between a YYYY-MM-DD birth date and `today`, by calendar date. */
export function ageOn(birthDate: string, today: Date): number {
  const [y, m, d] = birthDate.split('-').map(Number) as [number, number, number]
  const beforeBirthday = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)
  return today.getFullYear() - y - (beforeBirthday ? 1 : 0)
}

const years = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`

export function findRoute({ birthDate, workType, yearsExperience, heldLevel }: RouteInput, today: Date): Route {
  const age = ageOn(birthDate, today)
  const need = heldLevel ? LEVEL_RULES[4].yearsWithCertificate : LEVEL_RULES[4].years
  const documents: DocumentType[] = ['nic', ...DOCUMENTS_FOR[workType], ...(heldLevel ? (['nvq-certificate'] as const) : [])]

  const toLevel4: string[] = []
  if (age < LEVEL_RULES[4].age) toLevel4.push(`Be ${LEVEL_RULES[4].age} or older. You are ${age}.`)
  if (yearsExperience < need) {
    toLevel4.push(`Have ${years(need)} of experience${heldLevel ? ` with your Level ${heldLevel} certificate` : ''}. You have ${yearsExperience}.`)
  }

  if (!toLevel4.length) {
    const reason = heldLevel
      ? `You have a Level ${heldLevel} certificate and ${years(yearsExperience)} of experience. Level 4 asks for ${need}.`
      : `You have ${years(yearsExperience)} of experience. Level 4 asks for ${need}.`
    return { level: 4, age, reason, toLevel4, documents, needsKnowledgeTest: true }
  }
  // Someone who already holds Level 3 gains nothing from applying for it again.
  if (heldLevel !== 3 && age >= LEVEL_RULES[3].age && yearsExperience >= LEVEL_RULES[3].years) {
    const reason = `You have ${years(yearsExperience)} of experience. Level 3 asks for ${LEVEL_RULES[3].years}.`
    return { level: 3, age, reason, toLevel4, documents, needsKnowledgeTest: false }
  }
  const reason = heldLevel === 3
    ? 'You already have Level 3. You can go for Level 4 once you have what is listed below.'
    : `Level 3 asks for age ${LEVEL_RULES[3].age} and ${LEVEL_RULES[3].years} years of experience.`
  return { level: null, age, reason, toLevel4, documents, needsKnowledgeTest: false }
}
