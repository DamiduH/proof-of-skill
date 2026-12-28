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
  reason: Localized
  /** What is missing for Level 4. Empty when the level is 4. */
  toLevel4: Localized[]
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

export const DOCUMENTS: Record<DocumentType, { title: Localized; hint: Localized }> = {
  nic: {
    title: { en: 'National Identity Card', si: 'ජාතික හැඳුනුම්පත', ta: 'தேசிய அடையாள அட்டை' },
    hint: { en: 'The front, with your photo clear.', si: 'ඔබේ ඡායාරූපය පැහැදිලිව පෙනෙන ඉදිරිපස.', ta: 'உங்கள் படம் தெளிவாகத் தெரியும் முன்பக்கம்.' },
  },
  'gn-certificate': {
    title: { en: 'Grama Niladhari certificate', si: 'ග්‍රාම නිලධාරී සහතිකය', ta: 'கிராம அலுவலர் சான்றிதழ்' },
    hint: {
      en: 'It confirms your years of work and is countersigned at the Divisional Secretariat.',
      si: 'ඔබ වැඩ කළ වසර තහවුරු කරයි. ප්‍රාදේශීය ලේකම් කාර්යාලයෙන් අනු අත්සන් කළ යුතුයි.',
      ta: 'நீங்கள் வேலை செய்த ஆண்டுகளை உறுதிப்படுத்தும். பிரதேச செயலகத்தில் மேலொப்பமிடப்பட வேண்டும்.',
    },
  },
  'business-registration': {
    title: { en: 'Business registration', si: 'ව්‍යාපාර ලියාපදිංචි සහතිකය', ta: 'வணிகப் பதிவுச் சான்றிதழ்' },
    hint: { en: 'The registration certificate for your business.', si: 'ඔබේ ව්‍යාපාරයේ ලියාපදිංචි සහතිකය.', ta: 'உங்கள் வணிகத்தின் பதிவுச் சான்றிதழ்.' },
  },
  'employer-letter': {
    title: { en: 'Employer letter', si: 'සේවා ලිපිය', ta: 'வேலை வழங்குநர் கடிதம்' },
    hint: { en: 'It says what work you do and for how long.', si: 'ඔබ කරන වැඩ සහ කොපමණ කාලයක් කළාද යන්න එහි සඳහන් විය යුතුයි.', ta: 'நீங்கள் செய்யும் வேலையும் எவ்வளவு காலம் என்பதும் அதில் இருக்க வேண்டும்.' },
  },
  'epf-etf': {
    title: { en: 'EPF or ETF record', si: 'EPF හෝ ETF වාර්තාව', ta: 'EPF அல்லது ETF பதிவு' },
    hint: { en: 'If your employer pays EPF or ETF for you.', si: 'සේවා යෝජකයා ඔබ වෙනුවෙන් EPF හෝ ETF ගෙවනවා නම්.', ta: 'உங்கள் வேலை வழங்குநர் EPF அல்லது ETF செலுத்தினால்.' },
  },
  'overseas-letters': {
    title: { en: 'Overseas service letters', si: 'විදේශ සේවා ලිපි', ta: 'வெளிநாட்டு சேவைக் கடிதங்கள்' },
    hint: { en: 'The original letters from your employer abroad.', si: 'විදේශ සේවා යෝජකයාගේ මුල් ලිපි.', ta: 'வெளிநாட்டு வேலை வழங்குநரின் மூலக் கடிதங்கள்.' },
  },
  'nvq-certificate': {
    title: { en: 'Your NVQ certificate', si: 'ඔබේ NVQ සහතිකය', ta: 'உங்கள் NVQ சான்றிதழ்' },
    hint: { en: 'The Level 2 or 3 certificate you already have.', si: 'ඔබට දැනටමත් ඇති 2 හෝ 3 මට්ටමේ සහතිකය.', ta: 'உங்களிடம் ஏற்கனவே உள்ள மட்டம் 2 அல்லது 3 சான்றிதழ்.' },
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
const yearsTa = (n: number) => `${n} ${n === 1 ? 'ஆண்டு' : 'ஆண்டுகள்'}`

/** "You have … of experience. Level N asks for …", in each language. */
const experienceReason = (level: 3 | 4, has: number, need: number, held: HeldLevel): Localized => ({
  en: `You have ${held ? `a Level ${held} certificate and ` : ''}${years(has)} of experience. Level ${level} asks for ${need}.`,
  si: `ඔබට ${held ? `${held} මට්ටමේ සහතිකයක් සහ ` : ''}වසර ${has}ක පළපුරුද්දක් තිබේ. ${level} මට්ටමට වසර ${need}ක් අවශ්‍යයි.`,
  ta: `உங்களுக்கு ${held ? `மட்டம் ${held} சான்றிதழும் ${yearsTa(has)} அனுபவமும்` : `${yearsTa(has)} அனுபவம்`} உண்டு. மட்டம் ${level} இற்கு ${yearsTa(need)} தேவை.`,
})

export function findRoute({ birthDate, workType, yearsExperience, heldLevel }: RouteInput, today: Date): Route {
  const age = ageOn(birthDate, today)
  const need = heldLevel ? LEVEL_RULES[4].yearsWithCertificate : LEVEL_RULES[4].years
  const documents: DocumentType[] = ['nic', ...DOCUMENTS_FOR[workType], ...(heldLevel ? (['nvq-certificate'] as const) : [])]

  const toLevel4: Localized[] = []
  if (age < LEVEL_RULES[4].age) {
    toLevel4.push({
      en: `Be ${LEVEL_RULES[4].age} or older. You are ${age}.`,
      si: `වයස අවුරුදු ${LEVEL_RULES[4].age}ක් හෝ ඊට වැඩි විය යුතුයි. ඔබේ වයස ${age}යි.`,
      ta: `வயது ${LEVEL_RULES[4].age} அல்லது அதற்கு மேல் இருக்க வேண்டும். உங்கள் வயது ${age}.`,
    })
  }
  if (yearsExperience < need) {
    toLevel4.push({
      en: `Have ${years(need)} of experience${heldLevel ? ` with your Level ${heldLevel} certificate` : ''}. You have ${yearsExperience}.`,
      si: `${heldLevel ? `${heldLevel} මට්ටමේ සහතිකය සමඟ ` : ''}වසර ${need}ක පළපුරුද්දක් අවශ්‍යයි. ඔබට ඇත්තේ වසර ${yearsExperience}යි.`,
      ta: `${heldLevel ? `மட்டம் ${heldLevel} சான்றிதழுடன் ` : ''}${yearsTa(need)} அனுபவம் தேவை. உங்களுக்கு ${yearsTa(yearsExperience)} உண்டு.`,
    })
  }

  if (!toLevel4.length) {
    const reason = experienceReason(4, yearsExperience, need, heldLevel)
    return { level: 4, age, reason, toLevel4, documents, needsKnowledgeTest: true }
  }
  // Someone who already holds Level 3 gains nothing from applying for it again.
  if (heldLevel !== 3 && age >= LEVEL_RULES[3].age && yearsExperience >= LEVEL_RULES[3].years) {
    const reason = experienceReason(3, yearsExperience, LEVEL_RULES[3].years, 0)
    return { level: 3, age, reason, toLevel4, documents, needsKnowledgeTest: false }
  }
  const reason: Localized = heldLevel === 3
    ? {
        en: 'You already have Level 3. You can go for Level 4 once you have what is listed below.',
        si: 'ඔබට දැනටමත් 3 මට්ටම තිබේ. පහත සඳහන් දේ සම්පූර්ණ වූ පසු 4 මට්ටමට අයදුම් කළ හැකියි.',
        ta: 'உங்களிடம் ஏற்கனவே மட்டம் 3 உள்ளது. கீழே உள்ளவை நிறைவேறியதும் மட்டம் 4 இற்கு விண்ணப்பிக்கலாம்.',
      }
    : {
        en: `Level 3 asks for age ${LEVEL_RULES[3].age} and ${LEVEL_RULES[3].years} years of experience.`,
        si: `3 මට්ටමට වයස අවුරුදු ${LEVEL_RULES[3].age}ක් සහ වසර ${LEVEL_RULES[3].years}ක පළපුරුද්දක් අවශ්‍යයි.`,
        ta: `மட்டம் 3 இற்கு வயது ${LEVEL_RULES[3].age} உம் ${LEVEL_RULES[3].years} ஆண்டுகள் அனுபவமும் தேவை.`,
      }
  return { level: null, age, reason, toLevel4, documents, needsKnowledgeTest: false }
}
