import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { OPTIONAL_DOCUMENTS } from '@pos/shared'
import { finalClient, getApplication, latestResult, slotDay, slotTime } from '../lib/rpl'
import Icon from './Icon'

const STEPS = ['Join', 'Test', 'Skills', 'Final', 'Certificate']

/** Which steps are done, and what the worker should do before filming (null when nothing is waiting). */
export function journeyState({ application, result, final: state, skillsDone }) {
  const route = application?.route
  const docs = application?.documents || {}
  const asked = route?.level ? route.documents : []
  const sentBack = asked.filter((d) => docs[d]?.review?.decision === 'again')
  const missing = asked.filter((d) => !OPTIONAL_DOCUMENTS.includes(d) && !docs[d])
  const joined = Boolean(route?.level) && !missing.length && !sentBack.length
  const testAgain = result?.review?.decision === 'again'
  const tested = Boolean(result) && !testAgain
  // The assessor's approval of the filmed tasks finishes step 3, even with tasks left to film.
  const ready = state && !state.missing.length
  const final = state?.final
  const outcome = final?.result?.outcome
  const done = [joined, tested, skillsDone || Boolean(ready) || Boolean(final), outcome === 'competent', Boolean(final?.certificateCode)]
  let next = null
  if (final?.certificateCode) next = { to: '/final', title: 'See your result', text: 'Both assessors marked you competent. Open your certificate.' }
  else if (outcome) next = { to: '/final', title: 'See your final result', text: 'The units you passed and what to practise.' }
  else if (final) next = { to: '/final', title: 'Your final assessment', text: `${slotDay(final.slot)}, ${slotTime(final.slot)}` }
  else if (ready) next = { to: '/final', title: 'Book your final assessment', text: 'Pick a time and see what to have ready.' }
  else if (!application) next = { to: '/setup', title: 'Add your details', text: 'See your NVQ level and the documents you need.' }
  else if (sentBack.length) next = { to: '/route', title: `Take ${sentBack.length === 1 ? 'a document photo' : `${sentBack.length} document photos`} again`, text: 'An officer checked it. See what to change.' }
  else if (testAgain) next = { to: '/test', title: 'Take the knowledge test again', text: 'An officer checked your test. See why.' }
  else if (route.needsKnowledgeTest && !tested) next = { to: '/test', title: 'Take the knowledge test', text: 'Hear 5 questions and answer by speaking.' }
  else if (missing.length) next = { to: '/route', title: `Add ${missing.length} document${missing.length === 1 ? '' : 's'}`, text: 'Take a photo of each one.' }
  return { done, current: done.indexOf(false), next }
}

// The whole RPL route on Home: five steps and, before filming, the next thing to do.
// `preview` (dev-only): { application, result }, nothing loaded.
export default function Journey({ skillsDone, preview = null }) {
  const [data, setData] = useState(preview)
  useEffect(() => {
    if (preview) return
    let active = true
    Promise.all([getApplication(), latestResult(), finalClient.get().catch(() => null)])
      .then(([application, result, final]) => { if (active) setData({ application, result, final }) })
      .catch(() => {}) // the server may be asleep; Home works without this card
    return () => { active = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null

  const { done, current, next } = journeyState({ ...data, skillsDone })
  return (
    <section className="journey" aria-label="Your NVQ route">
      <ol>
        {STEPS.map((label, i) => (
          <li key={label} className={done[i] ? 'is-done' : i === current ? 'is-current' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="dot">{done[i] ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}</span>
            <span className="name">{label}{done[i] && <span className="sr-only"> (done)</span>}</span>
          </li>
        ))}
      </ol>
      {data.result?.review?.decision === 'approved' && <p className="journey-note">A TVEC officer approved your knowledge test.</p>}
      {data.result && !data.result.review && <p className="journey-note">Knowledge test sent: {data.result.marks} of {data.result.outOf} marks. A TVEC officer decides.</p>}
      {next && (
        <Link className="upnext-row" to={next.to}>
          <span className="ic"><Icon name={next.to === '/test' ? 'mic' : next.to === '/final' ? 'users' : next.to === '/route' ? 'camera' : 'user'} size={20} /></span>
          <span className="body"><span className="title">{next.title}</span><span className="label">{next.text}</span></span>
          <Icon name="chevron-right" size={20} />
        </Link>
      )}
    </section>
  )
}
