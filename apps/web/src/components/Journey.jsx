import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { OPTIONAL_DOCUMENTS } from '@pos/shared'
import { finalClient, getApplication, latestResult, slotDay, slotTime } from '../lib/rpl'
import { rplText } from '../lib/rplText'
import Icon from './Icon'

const step = (to, [title, text]) => ({ to, title, text })

/** Which steps are done, and what the worker should do before filming (null when nothing is waiting). */
export function journeyState({ application, result, final: state, skillsDone }, lang) {
  const x = rplText(lang).journey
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
  if (final?.certificateCode) next = step('/final', x.certificate)
  else if (outcome) next = step('/final', x.result)
  else if (final) next = step('/final', [x.booked, `${slotDay(final.slot, lang)}, ${slotTime(final.slot, lang)}`])
  else if (ready) next = step('/final', x.book)
  else if (!application) next = step('/setup', x.details)
  else if (sentBack.length) next = step('/route', x.photosAgain(sentBack.length))
  else if (testAgain) next = step('/test', x.testAgain)
  else if (route.needsKnowledgeTest && !tested) next = step('/test', x.test)
  else if (missing.length) next = step('/route', x.addDocuments(missing.length))
  return { done, current: done.indexOf(false), next }
}

// The whole RPL route on Home: five steps and, before filming, the next thing to do.
// `preview` (dev-only): { application, result }, nothing loaded.
export default function Journey({ skillsDone, lang, preview = null }) {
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

  const { done, current, next } = journeyState({ ...data, skillsDone }, lang)
  const x = rplText(lang).journey
  return (
    <section className="journey" aria-label={x.label} lang={lang}>
      <ol>
        {x.steps.map((label, i) => (
          <li key={label} className={done[i] ? 'is-done' : i === current ? 'is-current' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="dot">{done[i] ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}</span>
            <span className="name">{label}{done[i] && <span className="sr-only"> ({x.done})</span>}</span>
          </li>
        ))}
      </ol>
      {data.result?.review?.decision === 'approved' && <p className="journey-note">{x.testApproved}</p>}
      {data.result && !data.result.review && <p className="journey-note">{x.testSent(data.result.marks, data.result.outOf)}</p>}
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
