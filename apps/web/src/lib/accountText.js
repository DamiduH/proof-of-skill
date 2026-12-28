// Text for sign in, the delete page and the links to the privacy policy. Each line is [English, Sinhala, Tamil].
// The Sinhala and Tamil are the team's draft and need a native speaker's check.
import { forEachLanguage, listOf } from './languages'

const LINES = {
  links: {
    yourData: ['Your data', 'ඔබේ දත්ත', 'உங்கள் தரவு'],
    policy: ['Privacy policy', 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය', 'தனியுரிமைக் கொள்கை'],
    readPolicy: ['Read the full privacy policy', 'සම්පූර්ණ පෞද්ගලිකත්ව ප්‍රතිපත්තිය කියවන්න', 'முழுத் தனியுரிமைக் கொள்கையைப் படியுங்கள்'],
    deleteData: ['Delete my data', 'මගේ දත්ත මකන්න', 'என் தரவை நீக்கு'],
  },

  signIn: {
    title: [['Your Skill', 'On record'], ['ඔබේ හැකියාව', 'සාක්ෂි සමඟ'], ['உங்கள் திறமை', 'சான்றுடன்']],
    lead: [
      'Film your work. Build your NVQ evidence portfolio.',
      'ඔබේ වැඩ රූගත කරන්න. NVQ සඳහා ඔබේ සාක්ෂි ගොනුව හදාගන්න.',
      'உங்கள் வேலையை வீடியோ எடுங்கள். உங்கள் NVQ சான்றுகளைச் சேருங்கள்.',
    ],
    start: ['Start my portfolio', 'මගේ ගොනුව අරඹන්න', 'தொடங்குங்கள்'],
    say: ['SAY THE CODE', 'කේතය කියන්න', 'குறியீட்டைச் சொல்க'],
    prompt: ['Wire the new circuit', 'අලුත් පරිපථය වයර් කරන්න', 'புதிய மின்சுற்று அமைக்க'],
    google: ['Continue with Google', 'Google සමඟ ඉදිරියට', 'Google மூலம் தொடரவும்'],
    opening: ['Opening Google…', 'Google විවෘත කරමින්…', 'Google திறக்கிறது…'],
    free: ['Signs in with Google · Free', 'Google මගින් පිවිසේ · නොමිලේ', 'Google மூலம் உள்நுழைவு · இலவசம்'],
    fine: [
      'Pre-assessment only. The NVQ assessor makes the decision.',
      'මෙය පෙර තක්සේරුවක් පමණයි. තීරණය ගන්නේ NVQ තක්සේරුකරුයි.',
      'இது முன் மதிப்பீடு மட்டுமே. முடிவு செய்பவர் NVQ மதிப்பீட்டாளர்.',
    ],
    popupBlocked: [
      'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
      'ඔබේ බ්‍රවුසරය Google කවුළුව අවහිර කළා. මෙම පිටුවට pop-up සඳහා අවසර දී නැවත උත්සාහ කරන්න.',
      'உங்கள் உலாவி Google சாளரத்தைத் தடுத்தது. இந்தப் பக்கத்துக்கு pop-up அனுமதி கொடுத்து மீண்டும் முயலவும்.',
    ],
    failed: [
      'We couldn’t sign you in. Check your connection and try again.',
      'පිවිසීමට නොහැකි වුණා. ඔබේ සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.',
      'உள்நுழைய முடியவில்லை. உங்கள் இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.',
    ],
    quotesLabel: ['What trade workers told us', 'වෘත්තීය සේවකයන් අපට කී දේ', 'தொழிலாளர்கள் எங்களிடம் சொன்னவை'],
    quotes: listOf([
      { text: ['This is the first time I’m hearing about RPL.', 'RPL ගැන මම අහන පළමු වතාව මේක.', 'RPL பற்றி நான் கேள்விப்படுவது இதுவே முதல் முறை.'], who: ['Returnee from Kurunegala, 10+ years in Dubai', 'කුරුණෑගල, ඩුබායි හි වසර 10කට වැඩි සේවයෙන් පසු පැමිණි අයෙක්', 'குருநாகல், துபாயில் 10 ஆண்டுகளுக்கு மேல் வேலை செய்து திரும்பியவர்'] },
      { text: ['I’ve wired half the houses in this village. But on paper I don’t exist.', 'මේ ගමේ ගෙවල්වලින් බාගෙක වයරින් කළේ මම. ඒත් ලියවිල්ලක මම නැහැ.', 'இந்தக் கிராமத்தில் பாதி வீடுகளுக்கு வயரிங் செய்தது நான்தான். ஆனால் எந்த ஆவணத்திலும் நான் இல்லை.'], who: ['Sunil, 45, self-employed', 'සුනිල්, 45, ස්වයං රැකියා', 'சுனில், 45, சுயதொழில்'] },
      { text: ['Every day I’m at the centre is a day I’m not earning.', 'මධ්‍යස්ථානයට යන හැම දවසක්ම මට ආදායමක් නැති දවසක්.', 'நிலையத்துக்குச் செல்லும் ஒவ்வொரு நாளும் எனக்கு வருமானம் இல்லாத நாள்.'], who: ['Trade worker', 'වෘත්තීය සේවකයෙක්', 'தொழிலாளி'] },
      { text: ['The unit names are in English and I don’t know what half of them mean.', 'ඒකකවල නම් තියෙන්නේ ඉංග්‍රීසියෙන්. ඒවායින් බාගයක තේරුම මම දන්නේ නැහැ.', 'அலகுகளின் பெயர்கள் ஆங்கிலத்தில் உள்ளன. அவற்றில் பாதிக்கு அர்த்தம் எனக்குத் தெரியாது.'], who: ['Trade worker', 'වෘත්තීය සේවකයෙක්', 'தொழிலாளி'] },
    ]),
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
      'We can’t delete what Google already received to check your clips and answers, or a portfolio PDF someone has downloaded. If you want to keep your portfolio, download the PDF first.',
      'ඔබේ වීඩියෝ සහ පිළිතුරු පරීක්ෂා කිරීමට Google වෙත දැනටමත් ගිය දේ හෝ යමෙකු බාගත් සාක්ෂි ගොනුවේ PDF එකක් අපට මැකිය නොහැක. ඔබේ සාක්ෂි ගොනුව අවශ්‍ය නම්, මුලින් PDF එක බාගන්න.',
      'உங்கள் வீடியோக்களையும் பதில்களையும் சரிபார்க்க Google-க்கு ஏற்கனவே சென்றதையோ, யாராவது பதிவிறக்கிய சான்றுக் கோப்புறை PDF-ஐயோ எங்களால் நீக்க முடியாது. உங்கள் சான்றுக் கோப்புறை வேண்டும் என்றால், முதலில் PDF-ஐப் பதிவிறக்குங்கள்.',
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
