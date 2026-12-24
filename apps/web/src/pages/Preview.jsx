import { Link, useParams } from 'react-router-dom'
import { PreviewAuthProvider } from '../lib/auth'
import Setup from './Setup'
import Home from './Home'
import Record from './Record'
import Export from './Export'
import KnowledgeTest from './KnowledgeTest'
import Letter from './Letter'
import Officer from './Officer'
import OfficerApplication from './OfficerApplication'
import SignIn from './SignIn'
import YourRoute from './YourRoute'
import Assessor from './Assessor'
import AssessorCandidate from './AssessorCandidate'
import sampleAnalysis from '@pos/shared/data/sample-analysis.json'
import { findRoute } from '@pos/shared'
import { filmable } from '../lib/checklist'

// Dev-only: signed-in screens without Google sign-in, so they can be checked on a
// phone over the LAN dev server. App.jsx only adds this route under `npm run dev`.
const FAKE_USER = { uid: 'preview', displayName: 'Nimal Perera', email: 'preview@example.com' }

// ── Dummy data: one sample cook, Nimal, part-way through his portfolio ──
// Clip video: "dummy vid.mp4" in the repo root, streamed by the dev server (vite.config.js).
const DUMMY_VIDEO = '/dev-media/dummy.mp4'
const C = Object.fromEntries(filmable.map((c) => [c.id, c]))
const hoursAgo = (h) => ({ seconds: Math.floor(Date.now() / 1000) - h * 3600 })
const dayDate = (d) => ({ toDate: () => new Date(Date.now() - d * 86400000), seconds: Math.floor(Date.now() / 1000) - d * 86400 })

// What Gemini "saw" in each sample clip.
const EVIDENCE = {
  'M01.E1.PC1': 'Full uniform shown head to toe: jacket, apron, hairnet and closed shoes; no rings or watch.',
  'M01.E1.PC2': 'Washes for about 20 seconds: palms, backs, between fingers, thumbs and wrists, then dries with a paper towel.',
  'M01.E2.PC1': 'Pre-cleans the board, washes with detergent, rinses, sprays sanitiser and leaves it to air-dry.',
  'M01.E2.PC2': 'Puts food waste, plastics and paper into the colour-coded bins and closes each lid.',
  'M02.E1.PC1': 'Probes the chicken at 3 °C, checks the use-by date and smells the fish before signing the delivery note.',
  'M02.E1.PC2': 'Raw chicken on the bottom shelf, cooked rice labelled and dated above it, older stock moved to the front.',
  'M05.E1.PC1': 'Uses a cook’s knife with a claw grip on a board steadied with a damp cloth.',
  'M07.E2.PC1': 'Pan-fries fish skin-side down, turns it once and checks the flesh flakes before plating.',
}
const match = (id, strength = 'strong', start = '00:06', end = '00:41') => ({
  criterion_id: id, strength, confidence: strength === 'strong' ? 0.88 : 0.54, start, end, evidence: EVIDENCE[id] || 'Shows the step, close to the camera.',
})
const quality = { lighting: 'ok', work_visible: true, audio_clear: true, spoken_code_match: true, continuity: 'continuous', usable: true, issues: [] }
const clip = (i, id, { strength = 'strong', status = 'draft', decision, days = i } = {}) => ({
  docId: `preview-${i}`, clipId: `v${i}k7m2q9`, criterionId: id, unitId: C[id].unitId, status,
  source: 'in-app', verified: true, spokenCode: String(4810 + i), sha256: 'a3f9c2e81b7d4405e6c1f0b2d9a8e7c6',
  gpsArea: { label: 'Colombo 03 area' }, recordedAt: dayDate(days), videoUrl: DUMMY_VIDEO,
  analysis: { quality, matches: [match(id, strength)], summary: EVIDENCE[id] },
  ...(decision ? { decision } : {}),
})
const approved = (id, d = 1) => ({ items: { [id]: { status: 'approved', at: Date.now() - d * 86400000 } } })
const rejected = (id) => ({
  items: { [id]: { status: 'rejected', workerMessage: 'The pan is out of frame. Film again with the stove in view.', workerLanguage: 'en', at: hoursAgo(2) } },
})

// Home: 3 accepted, 2 waiting with the assessor, 2 not sent, 1 weak, 1 sent back.
const SAMPLE_CLIPS = [
  clip(1, 'M01.E1.PC1', { status: 'submitted', decision: approved('M01.E1.PC1', 3), days: 9 }),
  clip(2, 'M01.E1.PC2', { status: 'submitted', decision: approved('M01.E1.PC2', 3), days: 8 }),
  clip(3, 'M01.E2.PC1', { status: 'submitted', decision: approved('M01.E2.PC1', 2), days: 7 }),
  clip(4, 'M02.E1.PC2', { status: 'submitted', days: 4 }),
  clip(5, 'M05.E1.PC1', { status: 'submitted', days: 3 }),
  clip(6, 'M01.E2.PC2', { days: 2 }),
  clip(7, 'M02.E1.PC1', { status: 'submitted', decision: rejected('M02.E1.PC1'), days: 2 }),
  clip(8, 'M07.E2.PC1', { strength: 'partial', days: 1 }),
]

// Record: the result of filming the uniform check, with the stand-in clip to play back.
const REC = 'M01.E1.PC1'
const SAMPLE_RESULT = {
  analysis: {
    ...sampleAnalysis,
    timeline: [
      { start: '00:00', end: '00:05', action: 'Says the code 4821 and turns to face the camera.' },
      { start: '00:05', end: '00:24', action: 'Shows jacket, apron, hairnet and shoes from head to toe.' },
      { start: '00:24', end: '00:40', action: 'Holds up both hands: no rings or watch, nails short.' },
      { start: '00:40', end: '00:58', action: 'Explains why hair is covered and jewellery removed.' },
    ],
    quality: { ...quality, spoken_code_heard: '4821' },
    matches: [match(REC, 'strong', '00:05', '00:40'), match('M01.E1.PC2', 'partial', '00:24', '00:40')],
    gaps: [{ criterion_id: 'M01.E1.PC2', missing: 'the full hand wash at the sink' }],
    why_explanation: { present: true, start: '00:40', end: '00:58', summary: 'Hair and jewellery can fall into food and carry germs, so both are covered or removed before cooking.' },
    next_tip: 'Film the hand wash at the sink as its own clip next.',
    summary: 'Clear uniform check from head to toe with a good spoken reason. Hand washing is only partly shown.',
  },
  sha256: 'a3f9c2e81b7d4405e6c1f0b2d9a8e7c6', source: 'in-app', serverChecks: { hashMatches: true }, videoUrl: DUMMY_VIDEO,
}
const rec = (phase, result) => () => <Record profile={{ language: 'en' }} preview={{ criterionId: REC, phase, result, video: DUMMY_VIDEO }} />

// Portfolio: the accepted clips above plus two more, across three units.
const PF_CLIPS = [
  ...SAMPLE_CLIPS.filter((c) => c.decision && Object.values(c.decision.items)[0].status === 'approved'),
  clip(11, 'M02.E1.PC2', { status: 'submitted', decision: approved('M02.E1.PC2', 1), days: 4 }),
  clip(12, 'M05.E1.PC1', { status: 'submitted', decision: approved('M05.E1.PC1', 1), days: 3 }),
]
const PF_PROFILE = { name: 'Nimal Perera', language: 'si', yearsExperience: 6 }
const pf = (clips) => () => <Export preview={{ uid: 'preview-worker', clips, profile: PF_PROFILE }} />

// Assessor desk: three candidates' sent clips, some already decided, the rest waiting.
const sent = (uid, list) => list.filter((c) => c.status === 'submitted').map((c) => ({ ...c, uid, docId: `${uid}-${c.docId}` }))
const AS_CLIPS = [
  ...sent('nimal', SAMPLE_CLIPS),
  ...sent('kavitha', [
    clip(21, 'M01.E1.PC2', { status: 'submitted', days: 1 }),
    clip(22, 'M02.E1.PC2', { status: 'submitted', strength: 'partial', days: 1 }),
    clip(23, 'M05.E1.PC1', { status: 'submitted', decision: approved('M05.E1.PC1', 2), days: 5 }),
  ]),
  ...sent('saman', [
    clip(31, 'M07.E2.PC1', { status: 'submitted', days: 0 }),
    clip(32, 'M01.E2.PC2', { status: 'submitted', days: 0 }),
  ]),
]
const AS_PROFILES = {
  nimal: { name: 'Nimal Perera', language: 'si', yearsExperience: 6 },
  kavitha: { name: 'Kavitha Rajan', language: 'ta', yearsExperience: 9 },
  saman: { name: 'Saman Kumara', language: 'en', yearsExperience: 3 },
}
const desk = (clips) => () => <Assessor preview={{ clips, profiles: AS_PROFILES, linkFor: (uid) => `/preview/assessor-${uid}` }} />
const candidatePage = (uid) => () => (
  <AssessorCandidate
    key={uid}
    preview={{ uid, clips: AS_CLIPS.filter((c) => c.uid === uid), profile: AS_PROFILES[uid], back: '/preview/assessor', portfolio: '/preview/portfolio-assessor' }}
  />
)

// Join and the knowledge test: Sunil, a self-employed electrician. An invented person and NIC number.
const DETAILS = {
  language: 'si', trade: 'electrician', fullName: 'Sunil Perera', nic: '198506101234', birthDate: '1985-03-01',
  address: '12 Temple Road, Kurunegala', district: 'Kurunegala', workType: 'own-account', yearsExperience: 12, startYear: 2014, heldLevel: 0,
}
const joined = (patch, documents = {}) => {
  const d = { ...DETAILS, ...patch }
  return { ...d, route: findRoute(d, new Date()), documents }
}
const added = { uploadedAt: new Date().toISOString() }
const ELECTRICIAN = { language: 'si', trade: 'electrician' }
const routePage = (application) => () => <YourRoute profile={ELECTRICIAN} preview={{ application }} />

// Stands in for the server, so the whole test can be clicked through with a real camera and no API.
const SAMPLE_QA = [
  ['ජීවමාන වයරයක් තවමත් අල්ලාගෙන ඉන්න කෙනෙක් හමු වුණොත් මුලින්ම කරන්නේ මොකක්ද?', 'මුලින්ම main switch එක off කරනවා. අතින් අල්ලන්නේ නෑ.', 3, ['Switch off or isolate the supply first', 'Do not touch the person with bare hands']],
  ['ත්‍රිකලා මෝටරයකට phase failure relay එකක් සවි කරන්නේ ඇයි?', 'phase එකක් නැති වුණොත් motor එක පිච්චෙනවා, ඒක නවත්තන්න.', 2, ['The relay disconnects the supply so the motor does not burn out']],
]
const wait = (ms) => new Promise((r) => { setTimeout(r, ms) })
const answerFor = ([question, transcript, outOf, points]) => ({ question, transcript, outOf, marks: points.length, covered: points.map((point) => ({ point, quote: transcript })) })
function sampleClient() {
  const flags = []
  const takes = {}
  return {
    start: async () => ({ attemptId: 'sample', spokenCode: '4821', questions: SAMPLE_QA.length }),
    open: async (_id, n) => ({ question: SAMPLE_QA[n][0], secondsLeft: 120 }),
    audio: async () => { throw new Error('No audio in the preview') },
    answer: async (_id, n) => { await wait(900); takes[n] = (takes[n] || 0) + 1; return { transcript: SAMPLE_QA[n][1], canRetake: takes[n] < 2, secondsLeft: 90 } },
    transcribe: async (_id, n) => ({ transcript: SAMPLE_QA[n][1], canRetake: false, secondsLeft: 90 }),
    confirm: async (_id, n) => { await wait(700); return takes[n] ? answerFor(SAMPLE_QA[n]) : { ...answerFor(SAMPLE_QA[n]), transcript: null, marks: 0, covered: [] } },
    flag: async (_id, type, seconds) => { flags.push({ type, seconds, at: new Date().toISOString() }) },
    saveRecording: async () => {},
    finish: async () => sampleResult(flags),
  }
}
const sampleResult = (flags) => ({ attemptId: 'sample', review: null, finishedAt: new Date().toISOString(), marks: 3, outOf: 5, answers: SAMPLE_QA.map(answerFor), flags })
const SAMPLE_CLIENT = sampleClient()

// TVEC officer: three invented workers. Decisions change this copy until the page reloads.
const sampleDoc = (title, lines) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" font-family="sans-serif"><rect width="800" height="520" fill="#fff"/><text x="50" y="90" font-size="36" font-weight="700">${title}</text>${lines.map((x, i) => `<text x="50" y="${170 + i * 54}" font-size="27">${x}</text>`).join('')}<text x="50" y="480" font-size="24" fill="#888">SAMPLE, not a real document</text></svg>`)}`
const ago = (h) => new Date(Date.now() - h * 3600000).toISOString()
const officerTest = (review = null) => ({
  attemptId: 'sample', startedAt: ago(5), finishedAt: ago(4.8), spokenCode: '4821', hasRecording: true, marks: 3, outOf: 5, review,
  flags: [{ type: 'left-app', seconds: 6, at: ago(4.9) }],
  answers: [
    { question: SAMPLE_QA[0][0], questionEn: 'What do you do first if you find a person still touching a live conductor?', transcript: SAMPLE_QA[0][1], marks: 2, outOf: 3, hasAudio: true, points: [...SAMPLE_QA[0][3].map((point) => ({ point, quote: SAMPLE_QA[0][1] })), { point: 'Call for help', quote: null }] },
    { question: SAMPLE_QA[1][0], questionEn: 'Why is a phase failure relay fitted to a three-phase motor?', transcript: SAMPLE_QA[1][1], marks: 1, outOf: 2, hasAudio: true, points: [{ point: SAMPLE_QA[1][3][0], quote: SAMPLE_QA[1][1] }, { point: 'A motor that loses a phase draws too much current', quote: null }] },
  ],
})
const accepted = { decision: 'accepted', at: ago(20) }
const OFFICER_DATA = {
  sunil: { application: joined({}, { nic: { uploadedAt: ago(30) }, 'gn-certificate': { uploadedAt: ago(6) } }), test: officerTest() },
  kavitha: { application: joined({ fullName: 'Kavitha Rajan', nic: '907201234V', birthDate: '1990-07-08', language: 'ta', district: 'Jaffna', address: '4 Station Road, Jaffna', workType: 'employee', yearsExperience: 7, startYear: 2019 }, { nic: { uploadedAt: ago(50), review: accepted }, 'employer-letter': { uploadedAt: ago(49), review: { decision: 'again', reason: 'not-signed', at: ago(20) } } }), test: null },
  saman: { application: joined({ fullName: 'Saman Kumara', trade: 'cook', language: 'en' }, { nic: { uploadedAt: ago(70), review: accepted }, 'gn-certificate': { uploadedAt: ago(70), review: accepted } }), test: officerTest({ decision: 'approved', at: ago(3) }) },
}
const officerSample = {
  list: async () => Object.entries(OFFICER_DATA).map(([uid, { application: a, test }]) => ({
    uid, fullName: a.fullName, trade: a.trade, district: a.district, level: a.route.level, updatedAt: ago(72), test: !test ? 'none' : test.review?.decision || 'waiting',
    documentsWaiting: a.route.documents.filter((d) => a.documents[d] && !a.documents[d].review).length,
    documentsMissing: a.route.documents.filter((d) => (d !== 'epf-etf' && !a.documents[d]) || a.documents[d]?.review?.decision === 'again').length,
  })),
  get: async (uid) => structuredClone({ uid, updatedAt: ago(72), ...OFFICER_DATA[uid] }),
  documentUrl: async (uid, type) => {
    const a = OFFICER_DATA[uid].application
    return type === 'nic'
      ? sampleDoc('National Identity Card', [a.fullName, a.nic, `Born ${a.birthDate}`, a.address])
      : sampleDoc('Grama Niladhari certificate', [`I certify that ${a.fullName}`, `of ${a.address}`, `has worked in this trade since ${a.startYear}.`, 'Signed: G.N.     Countersigned: D.S.'])
  },
  recordingUrl: async () => DUMMY_VIDEO,
  answerUrl: async () => { throw new Error('No audio in the preview') },
  decideDocument: async (uid, type, { decision, reason }) => {
    OFFICER_DATA[uid].application.documents[type].review = { decision, reason, at: new Date().toISOString() }
    return officerSample.get(uid)
  },
  decideTest: async (uid, _id, body) => {
    OFFICER_DATA[uid].test.review = { ...body, at: new Date().toISOString() }
    return officerSample.get(uid)
  },
}
const officerPage = (uid) => () => <OfficerApplication client={officerSample} preview={{ uid, back: '/preview/officer' }} />
const testAgain = { decision: 'again', reason: 'interrupted', at: ago(2) }

const SCREENS = {
  signin: { label: 'Sign in', render: () => <SignIn /> },
  setup: { label: 'Setup (About your work)', render: () => <Setup preview /> },
  'setup-details': { label: 'Setup, step 2 (About you)', render: () => <Setup preview={{ step: 2 }} /> },
  route: { label: 'Your route: Level 4, informal electrician', render: routePage(joined()) },
  'route-added': { label: 'Your route: documents added', render: routePage(joined({}, { nic: added, 'gn-certificate': added })) },
  'route-l3': { label: 'Your route: Level 3 for now', render: routePage(joined({ yearsExperience: 2, workType: 'employee' })) },
  'route-none': { label: 'Your route: not open yet', render: routePage(joined({ yearsExperience: 1 })) },
  letter: { label: 'Grama Niladhari request letter', render: () => <Letter profile={ELECTRICIAN} preview={{ application: joined() }} /> },
  test: { label: 'Knowledge test (sample answers, real camera)', render: () => <KnowledgeTest profile={ELECTRICIAN} client={SAMPLE_CLIENT} preview={{}} /> },
  'test-result': { label: 'Knowledge test result', render: () => <KnowledgeTest profile={ELECTRICIAN} preview={{ result: sampleResult([{ type: 'left-app', seconds: 6, at: '' }]) }} /> },
  'test-again': { label: 'Knowledge test, sent back by the officer', render: () => <KnowledgeTest profile={ELECTRICIAN} client={SAMPLE_CLIENT} preview={{ sentBack: testAgain }} /> },
  'route-again': { label: 'Your route: one accepted, one sent back', render: routePage(joined({}, { nic: { ...added, review: accepted }, 'gn-certificate': { ...added, review: { decision: 'again', reason: 'not-signed', at: ago(2) } } })) },
  officer: { label: 'TVEC officer desk (3 workers, PC)', render: () => <Officer client={officerSample} preview={{ linkFor: (uid) => `/preview/officer-${uid}` }} /> },
  'officer-sunil': { label: 'TVEC officer: check Sunil', render: officerPage('sunil') },
  'officer-kavitha': { label: 'TVEC officer: Kavitha (letter sent back, no test)', render: officerPage('kavitha') },
  'officer-saman': { label: 'TVEC officer: Saman (all accepted)', render: officerPage('saman') },
  'home-journey': { label: 'Home with the five steps', render: () => <Home profile={{ language: 'en' }} previewClips={SAMPLE_CLIPS} previewJourney={{ application: joined({}, { nic: added }), result: null }} /> },
  'home-tested': { label: 'Home, test sent', render: () => <Home profile={{ language: 'en' }} previewClips={SAMPLE_CLIPS} previewJourney={{ application: joined({}, { nic: added, 'gn-certificate': added }), result: { marks: 3, outOf: 5 } }} /> },
  'home-again': { label: 'Home, document sent back', render: () => <Home profile={{ language: 'en' }} previewClips={SAMPLE_CLIPS} previewJourney={{ application: joined({}, { nic: added, 'gn-certificate': { ...added, review: { decision: 'again', reason: 'unclear', at: ago(2) } } }), result: { marks: 3, outOf: 5, review: accepted } }} /> },
  home: { label: 'Home (sample clips)', render: () => <Home profile={{ language: 'en' }} previewClips={SAMPLE_CLIPS} /> },
  'home-si': { label: 'Home in Sinhala (sample clips)', render: () => <Home profile={{ language: 'si' }} previewClips={SAMPLE_CLIPS} /> },
  'home-noredo': { label: 'Home, nothing to redo', render: () => <Home profile={{ language: 'en' }} previewClips={SAMPLE_CLIPS.slice(0, 4)} /> },
  'record': { label: 'Record: brief before filming', render: rec('idle') },
  'record-cam': { label: 'Record: camera open', render: rec('preview') },
  'record-rec': { label: 'Record: recording', render: rec('recording') },
  'record-checking': { label: 'Record: checking the clip', render: rec('checking') },
  'record-nocam': { label: 'Record: open in Chrome (WhatsApp, Facebook)', render: rec('nocam') },
  'record-notfound': { label: 'Record: task not found', render: () => <Record profile={{ language: 'en' }} preview={{ criterionId: 'NONE', phase: 'idle' }} /> },
  'record-result': { label: 'Record: result', render: rec('result', SAMPLE_RESULT) },
  portfolio: { label: 'Portfolio (5 accepted clips, 3 units)', render: pf(PF_CLIPS) },
  'portfolio-empty': { label: 'Portfolio, nothing accepted yet', render: pf([]) },
  assessor: { label: 'Assessor desk (3 candidates, PC)', render: desk(AS_CLIPS) },
  'assessor-nimal': { label: 'Assessor: review Nimal (video + chat)', render: candidatePage('nimal') },
  'assessor-kavitha': { label: 'Assessor: review Kavitha (Tamil)', render: candidatePage('kavitha') },
  'assessor-saman': { label: 'Assessor: review Saman', render: candidatePage('saman') },
  'assessor-empty': { label: 'Assessor desk, nothing sent yet', render: desk([]) },
  'portfolio-assessor': { label: 'Portfolio as the assessor sees it', render: () => <Export preview={{ uid: 'preview-worker', clips: PF_CLIPS, profile: PF_PROFILE, assessor: true, back: '/preview/assessor' }} /> },
  'home-empty': { label: 'Home, first visit (no clips)', render: () => <Home profile={{ language: 'en' }} previewClips={[]} /> },
}

export default function Preview() {
  const { screen } = useParams()
  const entry = SCREENS[screen]

  if (!entry) {
    return (
      <main className="page stack">
        <h1>Screen previews</h1>
        <p className="muted">Dev only. Nothing is saved.</p>
        {Object.entries(SCREENS).map(([key, { label }]) => (
          <Link key={key} className="row-item" to={`/preview/${key}`}>
            <span className="body"><span className="title">{label}</span></span>
          </Link>
        ))}
      </main>
    )
  }

  return <PreviewAuthProvider user={FAKE_USER}>{entry.render()}</PreviewAuthProvider>
}
