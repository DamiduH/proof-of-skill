import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { t } from '@pos/shared'
import { useAuth } from '../lib/auth'
import { firstChar, fmtDay } from '../lib/assessor'
import { checklistFor } from '../lib/checklist'
import { testsClient } from '../lib/rpl'
import { useDeskLanguage } from '../lib/deskLanguage'
import { deskError, deskText } from '../lib/deskText'
import AnswerAudio from '../components/AnswerAudio'
import { DeskLanguageChoice, DeskLanguageSwitch } from '../components/DeskLanguage'
import Icon from '../components/Icon'
import { AssessorOnly } from './Finals'

const ticksOf = (test) => test.answers.map((a) => a.points.map((p) => p.covered))

// One knowledge test. The assessor hears each answer and ticks the marking points the worker made, starting
// from the AI's ticks. The marks follow from the ticks; an officer makes the final decision.
// `preview` (dev-only /preview/test-check*): { uid, back }, with a sample `client`.
export default function TestCheck({ client = testsClient, preview = null }) {
  const params = useParams()
  const uid = preview?.uid || params.uid
  const { user, claims } = useAuth()
  const [lang, chooseLang] = useDeskLanguage()
  const d = deskText(lang)
  const x = d.tests
  const isAssessor = Boolean(preview) || claims.app_role === 'assessor'
  const [test, setTest] = useState(null)
  const [ticks, setTicks] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const show = (next) => { setTest(next); setTicks(ticksOf(next)) }
  const load = () => { setError(''); return client.get(uid).then(show).catch((e) => setError(e)) }
  useEffect(() => { if (isAssessor) load() }, [uid, isAssessor]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!isAssessor) return <AssessorOnly lang={lang} />
  if (!lang) return <DeskLanguageChoice onChange={chooseLang} />

  const own = !preview && user?.uid === uid
  const closed = test && !['to-check', 'checked'].includes(test.state)
  const locked = own || closed || busy
  const marks = (n) => Math.min(ticks[n].filter(Boolean).length, test.answers[n].outOf)
  const changed = test && JSON.stringify(ticks) !== JSON.stringify(ticksOf(test))
  const tick = (n, i) => setTicks((all) => all.map((row, r) => (r === n ? row.map((on, c) => (c === i ? !on : on)) : row)))

  async function send() {
    setBusy(true)
    setError('')
    try {
      show(await client.check(uid, test.attemptId, { checkedAt: test.checkedAt, answers: ticks.map((row) => row.flatMap((on, i) => (on ? [i] : []))) }))
    } catch (e) {
      setError(e)
    }
    setBusy(false)
  }

  return (
    <div className="desk as-shell" lang={lang}>
      <header className="as-topbar">
        <Link className="icon-btn" to={preview?.back || '/tests'} aria-label={x.back}><Icon name="chevron-left" size={18} /></Link>
        {test && (
          <>
            <span className="as-avatar lg" aria-hidden="true">{firstChar(test.fullName)}</span>
            <div className="as-who">
              <h1>{test.fullName}</h1>
              <p>{x.test} · {t(checklistFor(test.trade).trade.name, lang)} · {fmtDay(test.finishedAt, lang)} · {d.review.uses(d.languages[test.language])}</p>
            </div>
          </>
        )}
        <DeskLanguageSwitch lang={lang} onChange={chooseLang} />
      </header>

      <main className="as-main tc-main">
        {error && (
          <div className="banner danger" role="alert">
            <Icon name="alert" size={20} /><div className="body small">{deskError(error, lang)}</div>
            <button type="button" className="btn secondary sm" onClick={load}>{d.reload}</button>
          </div>
        )}
        {!test ? (
          !error && <div className="skeleton" aria-busy="true" style={{ height: 520 }} />
        ) : (
          <section className="as-panel" aria-label={x.test}>
            <header className="as-panel-head">
              <div className="spread"><p className="slot-kicker">{x.marks}</p><span className={`pill pill-${test.state === 'approved' ? 'approved' : test.state === 'again' ? 'warning' : test.state === 'checked' ? 'pending' : 'info'}`}>{x.state[test.state]}</span></div>
              <p className="progress-big"><b>{ticks.reduce((sum, _, n) => sum + marks(n), 0)}</b><span>{x.ofMarks(test.outOf)}</span></p>
              {!closed && <p className="small muted">{x.help} {x.englishPoints}</p>}
            </header>
            <div className="as-panel-body">
              <ol className="of-answers">
                {test.answers.map((a, n) => (
                  <li key={n} className="as-crit">
                    <div className="spread"><strong lang={test.language}>{a.question}</strong><span className="num">{marks(n)}/{a.outOf}</span></div>
                    {test.language !== 'en' && <p className="small muted" lang="en">{a.questionEn}</p>}
                    <p className="of-said" lang={a.transcript ? test.language : lang}>{a.transcript ? `“${a.transcript}”` : a.hasAudio ? x.notHeard : x.noAnswer}</p>
                    {a.hasAudio && <AnswerAudio id={`${test.attemptId}-${n}`} load={() => client.answerLink(uid, test.attemptId, n)} text={{ listen: x.listen, opening: x.opening, failed: x.playFailed, label: x.answer(n + 1) }} />}
                    {a.transcript !== null && (
                      <ul className="tc-points">
                        {a.points.map((p, i) => (
                          <li key={p.point}>
                            <label>
                              <input type="checkbox" checked={ticks[n][i]} disabled={locked} onChange={() => tick(n, i)} />
                              <span lang="en">{p.point}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                    {a.transcript !== null && <p className="xsmall muted">{x.aiGave(a.aiMarks, a.outOf)}{a.points.length > a.outOf && ` · ${x.anyOf(a.outOf)}`}</p>}
                  </li>
                ))}
              </ol>
              {closed || own ? <p className="small muted">{own ? deskError({ code: 'own_application', message: 'You can’t assess yourself.' }, lang) : x.closed}</p> : (
                <div className="as-actions of-actions">
                  {test.checkedAt && !changed ? (
                    <p className="small muted" role="status">{x.sent}</p>
                  ) : (
                    <button type="button" className="btn success sm" disabled={busy} onClick={send}><Icon name="send" size={16} />{busy ? d.sending : test.checkedAt ? x.sendChange : x.send}</button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
