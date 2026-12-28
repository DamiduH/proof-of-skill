// What a worker agrees to before filming. The screen (apps/web/src/pages/Consent.jsx) shows it, the
// API checks it. It must describe what the app really does: when that changes, change the text in all
// three languages and CONSENT_VERSION together, and every worker is asked again.
import type { Lang } from './types.ts'

export const CONSENT_VERSION = '2026-12-28'

/** users/{uid}/consents/{version}: written once by the worker, never changed (firestore.rules). */
export interface ConsentRecord {
  version: string
  /** The language the text was shown in when they agreed. */
  language: Lang
  /** Firestore server time. */
  agreedAt: unknown
}

export type ConsentPointId = 'record' | 'ai' | 'person' | 'keep' | 'choice'

export interface ConsentText {
  title: string
  lead: string
  points: { id: ConsentPointId; label: string; text: string }[]
  /** Right above the button: what tapping it means. */
  statement: string
  agree: string
  decline: string
  saving: string
  failed: string
}

export const CONSENT_TEXT: Record<Lang, ConsentText> = {
  en: {
    title: 'Before you film',
    lead: 'Read how bluetick uses your videos, then decide.',
    points: [
      {
        id: 'record',
        label: 'What we record',
        text: 'Your work, your face and your voice, and the time. If you allow location, we also save your area to about 1 km. We keep your name, trade and years of work. Ask other people before you film them.',
      },
      {
        id: 'ai',
        label: 'Google’s AI checks your clips',
        text: 'Each clip goes to Google Gemini, outside Sri Lanka. This is a free test version, so Google may use clips to improve its products, and its reviewers may watch them. We don’t send your name or location with the clip.',
      },
      {
        id: 'person',
        label: 'A person decides',
        text: 'bluetick’s assessors can watch your clips. An assessor makes the final decision, not the AI.',
      },
      {
        id: 'keep',
        label: 'How long we keep them',
        text: 'Clips are kept in private storage until the bluetick team deletes them. Nothing is deleted automatically yet.',
      },
      {
        id: 'choice',
        label: 'You can change your mind',
        text: 'You don’t have to agree, but you can’t film without agreeing. To stop later, or to have your clips deleted, ask the bluetick team.',
      },
    ],
    statement: 'By tapping “I agree”, you let bluetick record your face and voice and send your clips to Google outside Sri Lanka.',
    agree: 'I agree',
    decline: 'I don’t agree, sign me out',
    saving: 'Saving…',
    failed: 'Could not save your answer. Check your connection and try again.',
  },
  si: {
    title: 'වීඩියෝ කිරීමට පෙර',
    lead: 'bluetick ඔබේ වීඩියෝ භාවිත කරන ආකාරය කියවා, ඔබම තීරණය කරන්න.',
    points: [
      {
        id: 'record',
        label: 'අප පටිගත කරන දේ',
        text: 'ඔබේ වැඩය, මුහුණ, හඬ සහ වේලාව. ඔබ ස්ථානයට අවසර දුන්නොත්, ඔබ සිටින ප්‍රදේශයත් කිලෝමීටර 1ක පමණ නිරවද්‍යතාවෙන් සුරකිමු. ඔබේ නම, වෘත්තිය සහ වැඩ කළ වසර ගණනත් තබා ගනිමු. වෙනත් අය වීඩියෝ කිරීමට පෙර ඔවුන්ගෙන් අසන්න.',
      },
      {
        id: 'ai',
        label: 'Google හි AI ඔබේ වීඩියෝ පරීක්ෂා කරයි',
        text: 'සෑම වීඩියෝවක්ම ශ්‍රී ලංකාවෙන් පිටත ඇති Google Gemini වෙත යවනු ලැබේ. මෙය නොමිලේ දෙන අත්හදා බැලීමේ සංස්කරණයක් නිසා, Google සිය නිෂ්පාදන දියුණු කිරීමට වීඩියෝ භාවිත කළ හැකි අතර, එහි පරීක්ෂකයන්ට ඒවා නැරඹිය හැකිය. වීඩියෝව සමඟ ඔබේ නම හෝ ස්ථානය අප යවන්නේ නැත.',
      },
      {
        id: 'person',
        label: 'තීරණය ගන්නේ මිනිසෙක්',
        text: 'bluetick ඇගයුම්කරුවන්ට ඔබේ වීඩියෝ නැරඹිය හැකිය. අවසාන තීරණය ගන්නේ ඇගයුම්කරුවෙක් මිස AI නොවේ.',
      },
      {
        id: 'keep',
        label: 'තබා ගන්නා කාලය',
        text: 'bluetick කණ්ඩායම මකා දමන තෙක් වීඩියෝ පෞද්ගලික ගබඩාවක තබා ගනු ලැබේ. තවම කිසිවක් ස්වයංක්‍රීයව මැකෙන්නේ නැත.',
      },
      {
        id: 'choice',
        label: 'ඔබට අදහස වෙනස් කළ හැකිය',
        text: 'එකඟ වීම අනිවාර්ය නැත, නමුත් එකඟ නොවී වීඩියෝ කළ නොහැක. පසුව නතර කිරීමට හෝ ඔබේ වීඩියෝ මකා දැමීමට bluetick කණ්ඩායමට කියන්න.',
      },
    ],
    statement: '“මම එකඟයි” එබීමෙන්, ඔබේ මුහුණ සහ හඬ පටිගත කිරීමටත්, ඔබේ වීඩියෝ ශ්‍රී ලංකාවෙන් පිටත Google වෙත යැවීමටත් ඔබ bluetick වෙත අවසර දෙයි.',
    agree: 'මම එකඟයි',
    decline: 'මම එකඟ නැහැ, ගිණුමෙන් ඉවත් වන්න',
    saving: 'සුරකිමින්…',
    failed: 'ඔබේ පිළිතුර සුරැකීමට නොහැකි විය. අන්තර්ජාල සම්බන්ධතාව බලා නැවත උත්සාහ කරන්න.',
  },
  ta: {
    title: 'படம் எடுக்கும் முன்',
    lead: 'உங்கள் வீடியோக்களை bluetick எப்படிப் பயன்படுத்துகிறது என்று படித்து, நீங்களே முடிவு செய்யுங்கள்.',
    points: [
      {
        id: 'record',
        label: 'நாங்கள் பதிவு செய்வது',
        text: 'உங்கள் வேலை, முகம், குரல் மற்றும் நேரம். இருப்பிடத்திற்கு அனுமதி கொடுத்தால், நீங்கள் இருக்கும் பகுதியையும் சுமார் 1 கி.மீ. அளவில் சேமிப்போம். உங்கள் பெயர், தொழில், வேலை செய்த ஆண்டுகளையும் வைத்திருப்போம். மற்றவர்களைப் படம் எடுக்கும் முன் அவர்களிடம் கேளுங்கள்.',
      },
      {
        id: 'ai',
        label: 'Google-இன் AI உங்கள் வீடியோக்களைச் சரிபார்க்கும்',
        text: 'ஒவ்வொரு வீடியோவும் இலங்கைக்கு வெளியே உள்ள Google Gemini-க்கு அனுப்பப்படும். இது இலவச சோதனைப் பதிப்பு என்பதால், Google தன் தயாரிப்புகளை மேம்படுத்த வீடியோக்களைப் பயன்படுத்தலாம்; அதன் மதிப்பாய்வாளர்கள் அவற்றைப் பார்க்கலாம். வீடியோவுடன் உங்கள் பெயரையோ இருப்பிடத்தையோ அனுப்ப மாட்டோம்.',
      },
      {
        id: 'person',
        label: 'முடிவு செய்வது ஒரு மனிதர்',
        text: 'bluetick மதிப்பீட்டாளர்கள் உங்கள் வீடியோக்களைப் பார்க்க முடியும். இறுதி முடிவை எடுப்பது ஒரு மதிப்பீட்டாளர், AI அல்ல.',
      },
      {
        id: 'keep',
        label: 'எவ்வளவு காலம் வைத்திருப்போம்',
        text: 'bluetick குழு நீக்கும் வரை வீடியோக்கள் தனிப்பட்ட சேமிப்பகத்தில் இருக்கும். இப்போதைக்கு எதுவும் தானாக நீக்கப்படாது.',
      },
      {
        id: 'choice',
        label: 'உங்கள் முடிவை மாற்றலாம்',
        text: 'நீங்கள் சம்மதிக்க வேண்டிய கட்டாயம் இல்லை, ஆனால் சம்மதிக்காமல் படம் எடுக்க முடியாது. பின்னர் நிறுத்த அல்லது உங்கள் வீடியோக்களை நீக்க, bluetick குழுவிடம் கேளுங்கள்.',
      },
    ],
    statement: '“சம்மதிக்கிறேன்” என்பதைத் தட்டினால், உங்கள் முகத்தையும் குரலையும் பதிவு செய்யவும், வீடியோக்களை இலங்கைக்கு வெளியே Google-க்கு அனுப்பவும் bluetick-க்கு அனுமதி தருகிறீர்கள்.',
    agree: 'சம்மதிக்கிறேன்',
    decline: 'சம்மதிக்கவில்லை, வெளியேறு',
    saving: 'சேமிக்கிறது…',
    failed: 'உங்கள் பதிலைச் சேமிக்க முடியவில்லை. இணைய இணைப்பைப் பார்த்து மீண்டும் முயலுங்கள்.',
  },
}
