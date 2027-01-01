// Text for the delete page and the links to the privacy policy. Each line is [English, Sinhala, Tamil].
// The Sinhala and Tamil are the team's draft and need a native speaker's check.
import { forEachLanguage, listOf } from './languages'

const LINES = {
  links: {
    yourData: ['Your data', 'ඔබේ දත්ත', 'உங்கள் தரவு'],
    policy: ['Privacy policy', 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය', 'தனியுரிமைக் கொள்கை'],
    readPolicy: ['Read the full privacy policy', 'සම්පූර්ණ පෞද්ගලිකත්ව ප්‍රතිපත්තිය කියවන්න', 'முழுத் தனியுரிமைக் கொள்கையைப் படியுங்கள்'],
    // Consent screen: scrolls down to the main button.
    toAgree: ['Go to “I agree”', '“මම එකඟයි” වෙත යන්න', 'சம்மதிக்க கீழே செல்லுங்கள்'],
    deleteData: ['Delete my data', 'මගේ දත්ත මකන්න', 'என் தரவை நீக்கு'],
  },

  remove: {
    title: ['Delete my data', 'මගේ දත්ත මකන්න', 'என் தரவை நீக்கு'],
    lead: ['This closes your account and can’t be undone.', 'මෙයින් ඔබේ ගිණුම වැසේ. එය ආපසු හැරවිය නොහැක.', 'இது உங்கள் கணக்கை மூடும். இதை மாற்ற முடியாது.'],
    goes: ['We delete', 'අප මකා දමන දේ', 'நாங்கள் நீக்குபவை'],
    items: listOf([
      ['Your account, details and document photos', 'ඔබේ ගිණුම, විස්තර සහ ලියවිලිවල ඡායාරූප', 'உங்கள் கணக்கு, விபரங்கள், ஆவணப் படங்கள்'],
      ['All your clips and your portfolio', 'ඔබේ සියලුම වීඩියෝ සහ සාක්ෂි ගොනුව', 'உங்கள் எல்லா வீடியோக்களும் சான்றுக் கோப்புறையும்'],
      ['Your knowledge test, with its recordings', 'ඔබේ දැනුම පරීක්ෂණය සහ එහි පටිගත කිරීම්', 'உங்கள் அறிவுப் பரீட்சையும் அதன் பதிவுகளும்'],
      ['Your results and sample certificate. Its QR code stops working', 'ඔබේ ප්‍රතිඵල සහ ආදර්ශ සහතිකය. එහි QR කේතය ක්‍රියා විරහිත වේ', 'உங்கள் முடிவுகளும் மாதிரிச் சான்றிதழும். அதன் QR குறியீடு வேலை செய்யாது'],
    ]),
    stays: [
      'We can’t delete what Google or Roar AI already received to check your clips and answers, or a portfolio PDF someone has downloaded. If you want to keep your portfolio, download the PDF first.',
      'ඔබේ වීඩියෝ සහ පිළිතුරු පරීක්ෂා කිරීමට Google හෝ Roar AI වෙත දැනටමත් ගිය දේ හෝ යමෙකු බාගත් සාක්ෂි ගොනුවේ PDF එකක් අපට මැකිය නොහැක. ඔබේ සාක්ෂි ගොනුව අවශ්‍ය නම්, මුලින් PDF එක බාගන්න.',
      'உங்கள் வீடியோக்களையும் பதில்களையும் சரிபார்க்க Google-க்கோ Roar AI-க்கோ ஏற்கனவே சென்றதையோ, யாராவது பதிவிறக்கிய சான்றுக் கோப்புறை PDF-ஐயோ எங்களால் நீக்க முடியாது. உங்கள் சான்றுக் கோப்புறை வேண்டும் என்றால், முதலில் PDF-ஐப் பதிவிறக்குங்கள்.',
    ],
    account: [(email) => `Signed in as ${email}`, (email) => `පිවිසී ඇති ගිණුම: ${email}`, (email) => `உள்நுழைந்துள்ள கணக்கு: ${email}`],
    next: ['Delete my data', 'මගේ දත්ත මකන්න', 'என் தரவை நீக்கு'],
    sure: ['Delete everything for good?', 'සියල්ල සදහටම මකන්නද?', 'எல்லாவற்றையும் நிரந்தரமாக நீக்கவா?'],
    yes: ['Yes, delete everything', 'ඔව්, සියල්ල මකන්න', 'ஆம், எல்லாவற்றையும் நீக்கு'],
    no: ['No, keep my data', 'නැහැ, මගේ දත්ත තබා ගන්න', 'வேண்டாம், என் தரவு இருக்கட்டும்'],
    deleting: ['Deleting… This can take a minute.', 'මකමින්… විනාඩියක් පමණ ගත විය හැක.', 'நீக்குகிறது… ஒரு நிமிடம் ஆகலாம்.'],
    done: ['Your data is deleted', 'ඔබේ දත්ත මකා දැමුවා', 'உங்கள் தரவு நீக்கப்பட்டது'],
    doneText: ['Your account is closed and you are signed out.', 'ඔබේ ගිණුම වසා, ඔබව ඉවත් කළා.', 'உங்கள் கணக்கு மூடப்பட்டு, நீங்கள் வெளியேற்றப்பட்டீர்கள்.'],
    toStart: ['Go to the start page', 'ආරම්භක පිටුවට යන්න', 'தொடக்கப் பக்கத்துக்குச் செல்'],
    noServer: ['Deleting in the app is not available here. Please write to us.', 'මෙහි යෙදුම තුළින් මැකීමට නොහැක. කරුණාකර අපට ලියන්න.', 'இங்கே செயலியில் நீக்க முடியாது. தயவுசெய்து எங்களுக்கு எழுதுங்கள்.'],
    back: ['Back', 'ආපසු', 'பின்செல்'],
  },
}

export const ACCOUNT_TEXT = forEachLanguage(LINES)
export const accountText = (lang) => ACCOUNT_TEXT[lang] || ACCOUNT_TEXT.en
