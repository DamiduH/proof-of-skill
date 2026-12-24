import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { OPTIONAL_DOCUMENTS } from '@pos/shared'
import { getApplication, latestResult } from '../lib/rpl'
import Icon from './Icon'

const STEPS = ['Join', 'Test', 'Skills', 'Final', 'Certificate']

/** Which steps are done, and what the worker should do before filming (null when nothing is waiting). */
export function journeyState({ application, result, skillsDone }) {
  const route = application?.route
  const missing = route?.level ? route.documents.filter((d) => !OPTIONAL_DOCUMENTS.includes(d) && !application.documents[d]) : []
  const joined = Boolean(route?.level) && !missing.length
  const tested = Boolean(result)
  const done = [joined, tested, skillsDone, false, false]
  let next = null
  if (!application) next = { to: '/setup', title: 'Add your details', text: 'See your NVQ level and the documents you need.' }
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
    Promise.all([getApplication(), latestResult()])
      .then(([application, result]) => { if (active) setData({ application, result }) })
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
      {data.result && <p className="journey-note">Knowledge test sent: {data.result.marks} of {data.result.outOf} marks. A TVEC officer decides.</p>}
      {next && (
        <Link className="upnext-row" to={next.to}>
          <span className="ic"><Icon name={next.to === '/test' ? 'mic' : next.to === '/route' ? 'camera' : 'user'} size={20} /></span>
          <span className="body"><span className="title">{next.title}</span><span className="label">{next.text}</span></span>
          <Icon name="chevron-right" size={20} />
        </Link>
      )}
    </section>
  )
}
