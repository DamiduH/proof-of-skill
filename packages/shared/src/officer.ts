// What a TVEC officer can send back to a worker. Fixed sentences instead of a typed note: they are
// already translated, so nothing about a document or a person has to go to Gemini for translation.
import type { DocumentType } from './route.ts'
import type { Localized } from './types.ts'

export const DOCUMENT_REASONS = {
  unclear: {
    en: 'The photo is not clear. Take it again in good light, with the whole page in view.',
    si: 'ඡායාරූපය පැහැදිලි නැහැ. හොඳ එළියක, මුළු පිටුවම පෙනෙන සේ නැවත ගන්න.',
    ta: 'படம் தெளிவாக இல்லை. நல்ல வெளிச்சத்தில், முழுப் பக்கமும் தெரியும்படி மீண்டும் எடுக்கவும்.',
  },
  'wrong-document': {
    en: 'This is a different document. Please add the one asked for.',
    si: 'මෙය වෙනත් ලියවිල්ලක්. කරුණාකර ඉල්ලා ඇති ලියවිල්ල එක් කරන්න.',
    ta: 'இது வேறு ஆவணம். கேட்கப்பட்ட ஆவணத்தைச் சேர்க்கவும்.',
  },
  'details-differ': {
    en: 'The document does not match your details. Check both and send them again.',
    si: 'ලියවිල්ල ඔබේ විස්තර සමඟ ගැළපෙන්නේ නැහැ. දෙකම පරීක්ෂා කර නැවත එවන්න.',
    ta: 'ஆவணம் உங்கள் விபரங்களுடன் பொருந்தவில்லை. இரண்டையும் சரிபார்த்து மீண்டும் அனுப்பவும்.',
  },
  'not-signed': {
    en: 'A signature or stamp is missing.',
    si: 'අත්සනක් හෝ මුද්‍රාවක් අඩුයි.',
    ta: 'கையொப்பம் அல்லது முத்திரை இல்லை.',
  },
} as const satisfies Record<string, Localized>
export type DocumentReason = keyof typeof DOCUMENT_REASONS

export const TEST_REASONS = {
  'more-practice': {
    en: 'Your answers did not cover enough points yet. Practise and take the test again.',
    si: 'ඔබේ පිළිතුරුවල තවමත් ප්‍රමාණවත් කරුණු නැහැ. පුහුණු වී නැවත පරීක්ෂණයට පෙනී සිටින්න.',
    ta: 'உங்கள் பதில்களில் இன்னும் போதுமான விடயங்கள் இல்லை. பயிற்சி செய்து மீண்டும் பரீட்சைக்குத் தோற்றவும்.',
  },
  interrupted: {
    en: 'The test was interrupted. Take it again and stay in the app.',
    si: 'පරීක්ෂණයට බාධා වුණා. යෙදුමෙන් පිටතට නොගොස් නැවත පෙනී සිටින්න.',
    ta: 'பரீட்சை இடையில் தடைப்பட்டது. செயலியை விட்டு வெளியேறாமல் மீண்டும் தோற்றவும்.',
  },
  'not-visible': {
    en: 'We could not see you clearly in the recording. Take the test again with your face in view.',
    si: 'පටිගත කිරීමේ ඔබව පැහැදිලිව පෙනුණේ නැහැ. මුහුණ පෙනෙන සේ නැවත පරීක්ෂණයට පෙනී සිටින්න.',
    ta: 'பதிவில் நீங்கள் தெளிவாகத் தெரியவில்லை. முகம் தெரியும்படி மீண்டும் பரீட்சைக்குத் தோற்றவும்.',
  },
} as const satisfies Record<string, Localized>
export type TestReason = keyof typeof TEST_REASONS

/** Only documents that need an office's signature can come back for a missing one. */
export const reasonsFor = (type: DocumentType): DocumentReason[] =>
  (Object.keys(DOCUMENT_REASONS) as DocumentReason[]).filter((r) => r !== 'not-signed' || !['nic', 'epf-etf'].includes(type))
