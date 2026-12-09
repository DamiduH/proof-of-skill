import { Link, useParams } from 'react-router-dom'
import { PreviewAuthProvider } from '../lib/auth'
import Setup from './Setup'
import Home from './Home'
import Record from './Record'
import sampleAnalysis from '@pos/shared/data/sample-analysis.json'
import { filmable } from '../lib/checklist'

// Dev-only: signed-in screens without Google sign-in, so they can be checked on a
// phone over the LAN dev server. App.jsx only adds this route under `npm run dev`.
const FAKE_USER = { uid: 'preview', displayName: 'Preview Worker', email: 'preview@example.com' }

// Sample clips for Home: a few strong, one weak, one sent back by the assessor for a re-take.
const at = (min) => ({ seconds: 1765000000 + min * 60 })
const clip = (i, criterionId, strength, extra = {}) => ({
  docId: `preview-${i}`,
  criterionId,
  status: 'draft',
  recordedAt: at(i),
  analysis: { quality: { usable: true }, matches: [{ criterion_id: criterionId, strength, confidence: strength === 'strong' ? 0.9 : 0.5 }] },
  ...extra,
})
const SAMPLE_CLIPS = [
  clip(1, filmable[0].id, 'strong'),
  clip(2, filmable[1].id, 'strong'),
  clip(3, filmable[2].id, 'strong', { status: 'submitted' }),
  clip(4, filmable[3].id, 'partial'),
  clip(5, filmable[4].id, 'strong', {
    status: 'submitted',
    decision: { items: { [filmable[4].id]: { status: 'rejected', workerMessage: 'The pan is out of frame. Film again with the stove in view.', workerLanguage: 'en', at: { seconds: Math.floor(Date.now() / 1000) - 2 * 3600 } } } },
  }),
]

const REC = filmable[0].id
const SAMPLE_RESULT = {
  analysis: { ...sampleAnalysis, matches: sampleAnalysis.matches.map((m, i) => (i ? m : { ...m, criterion_id: REC })) },
  sha256: 'preview', source: 'in-app', serverChecks: { hashMatches: true },
}
const rec = (phase, result) => () => <Record profile={{ language: 'en' }} preview={{ criterionId: REC, phase, result }} />

const SCREENS = {
  setup: { label: 'Setup (About your work)', render: () => <Setup preview /> },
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
