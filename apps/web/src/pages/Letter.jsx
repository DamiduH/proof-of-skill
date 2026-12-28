import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t } from '@pos/shared'
import { checklistFor } from '../lib/checklist'
import { getApplication } from '../lib/rpl'
import { errorText, rplText } from '../lib/rplText'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'

const LANGS = [['si', 'සිංහල'], ['ta', 'தமிழ்'], ['en', 'English']]

// The request a worker takes to the Grama Niladhari. NVQ Circular 02/2025 asks for a certificate that
// confirms the years of work, countersigned by the Divisional Secretariat. It gives no template, so the
// wording is the team's draft. The Sinhala and Tamil need a native speaker's check.
const TEXT = {
  en: {
    to: 'To the Grama Niladhari',
    subject: 'Request for a certificate to confirm my years of work',
    intro: (a, trade) => `I have worked as ${trade} since ${a.startYear} (${a.yearsExperience} years) and I still do this work. I am applying for the National Vocational Qualification (NVQ) Level ${a.route.level ?? 4} through Recognition of Prior Learning (RPL).`,
    ask: 'Please give me a certificate that states:',
    points: ['my full name, NIC number and address', 'my trade, and that I still work in it', 'the year I started and my total years of work'],
    end: 'The certificate must also be countersigned by the Divisional Secretariat (NVQ Circular 02/2025).',
    labels: { name: 'Name', nic: 'NIC number', address: 'Address', district: 'District', date: 'Date', sign: 'Signature' },
  },
  si: {
    to: 'ග්‍රාම නිලධාරී මහත්මයා / මහත්මිය වෙත',
    subject: 'මගේ සේවා පළපුරුද්ද තහවුරු කරන සහතිකයක් ඉල්ලීම',
    intro: (a, trade) => `මම ${a.startYear} වසරේ සිට (වසර ${a.yearsExperience}ක්) වෘත්තීයව ${trade} ලෙස වැඩ කරන අතර දැනටත් එම රැකියාවේ නියැලෙමි. පූර්ව ඉගෙනුම් හඳුනාගැනීමේ (RPL) ක්‍රමය යටතේ ජාතික වෘත්තීය සුදුසුකම් (NVQ) ${a.route.level ?? 4} මට්ටම සඳහා අයදුම් කරමි.`,
    ask: 'කරුණාකර පහත කරුණු සඳහන් සහතිකයක් ලබා දෙන්න:',
    points: ['මගේ සම්පූර්ණ නම, ජාතික හැඳුනුම්පත් අංකය සහ ලිපිනය', 'මගේ වෘත්තිය සහ දැනටත් එම වෘත්තියේ නියැලෙන බව', 'වැඩ ආරම්භ කළ වසර සහ මුළු සේවා කාලය'],
    end: 'මෙම සහතිකය ප්‍රාදේශීය ලේකම් කාර්යාලයෙන් ද අනු අත්සන් කළ යුතුය (NVQ චක්‍රලේඛ 02/2025).',
    labels: { name: 'නම', nic: 'ජා.හැ. අංකය', address: 'ලිපිනය', district: 'දිස්ත්‍රික්කය', date: 'දිනය', sign: 'අත්සන' },
  },
  ta: {
    to: 'கிராம அலுவலர் அவர்களுக்கு',
    subject: 'எனது பணி அனுபவத்தை உறுதிப்படுத்தும் சான்றிதழுக்கான கோரிக்கை',
    intro: (a, trade) => `நான் ${a.startYear} ஆம் ஆண்டு முதல் (${a.yearsExperience} ஆண்டுகள்) ${trade} ஆகப் பணிபுரிந்து வருகிறேன்; இப்போதும் இத்தொழிலைச் செய்கிறேன். முன் கற்றலை அங்கீகரித்தல் (RPL) முறையில் தேசிய தொழில் தகைமை (NVQ) மட்டம் ${a.route.level ?? 4} இற்கு விண்ணப்பிக்கிறேன்.`,
    ask: 'பின்வரும் விபரங்களைக் குறிப்பிடும் சான்றிதழை வழங்குமாறு கேட்டுக்கொள்கிறேன்:',
    points: ['எனது முழுப் பெயர், தேசிய அடையாள அட்டை இலக்கம், முகவரி', 'எனது தொழில், இப்போதும் அத்தொழிலைச் செய்கிறேன் என்பது', 'தொழிலைத் தொடங்கிய ஆண்டு, மொத்தப் பணிக்காலம்'],
    end: 'இச்சான்றிதழ் பிரதேச செயலகத்தாலும் மேலொப்பமிடப்பட வேண்டும் (NVQ சுற்றறிக்கை 02/2025).',
    labels: { name: 'பெயர்', nic: 'தே.அ.அ. இலக்கம்', address: 'முகவரி', district: 'மாவட்டம்', date: 'திகதி', sign: 'கையொப்பம்' },
  },
}

export default function Letter({ profile, preview = null }) {
  const [application, setApplication] = useState(preview?.application)
  const [error, setError] = useState('')
  const [lang, setLang] = useState(profile.language || 'si') // the letter's language; the page keeps the worker's
  const mine = profile.language || 'en'
  const page = rplText(mine)

  useEffect(() => { if (!preview) getApplication().then(setApplication).catch((e) => setError(errorText(e, mine))) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (application === undefined && !error) return <LoadingScreen />

  const x = TEXT[lang]
  const back = preview ? '/preview/route' : '/route'
  const name = application && t(checklistFor(application.trade).trade.name, lang).split(' (')[0]
  const trade = lang === 'en' && name ? `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}` : name
  return (
    <main className="wash letter-page" lang={mine}>
      <div className="page">
        <div className="no-print">
          <div className="topnav">
            <Link className="icon-btn back" to={back} aria-label={page.back}><Icon name="chevron-left" /></Link>
          </div>
          <h1 className="rec-title">{page.letter.title}</h1>
          <p className="page-lead">{page.letter.lead}</p>
          <div className="segmented" role="group" aria-label={page.letter.language} style={{ marginTop: 'var(--space-5)' }}>
            {LANGS.map(([code, label]) => (
              <button key={code} type="button" aria-pressed={lang === code} lang={code} onClick={() => setLang(code)}>{label}</button>
            ))}
          </div>
        </div>

        {application ? (
          <>
            <article className="letter" lang={lang}>
              <p>{x.to},</p>
              <h2>{x.subject}</h2>
              <p>{x.intro(application, trade)}</p>
              <p>{x.ask}</p>
              <ol>{x.points.map((p) => <li key={p}>{p}</li>)}</ol>
              <p>{x.end}</p>
              <dl>
                <dt>{x.labels.name}</dt><dd>{application.fullName}</dd>
                <dt>{x.labels.nic}</dt><dd>{application.nic}</dd>
                <dt>{x.labels.address}</dt><dd>{application.address}</dd>
                <dt>{x.labels.district}</dt><dd>{application.district}</dd>
              </dl>
              <div className="letter-sign"><span>{x.labels.date}</span><span>{x.labels.sign}</span></div>
            </article>
            <div className="sticky-cta no-print">
              <button type="button" className="btn dark block cta" onClick={() => window.print()}><Icon name="download" size={20} />{page.letter.print}</button>
            </div>
          </>
        ) : (
          <div className="banner danger" role="alert" style={{ marginTop: 'var(--space-6)' }}>
            <Icon name="alert" size={20} />
            <div className="body small">{error || page.letter.detailsFirst}</div>
          </div>
        )}
      </div>
    </main>
  )
}
