import { useEffect, useState } from 'react'
import { criteriaFor, MIN_APPROVED_TASKS } from '@pos/shared'
import { approvedByCriterion } from '../lib/review'
import { portfolioClient } from '../lib/rpl'
import Icon from './Icon'

/** Assessor's review page: say the filmed tasks are enough for the final assessment (the pre-assessment). */
export default function PortfolioApproval({ uid, pending, clips, trade }) {
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { portfolioClient.get(uid).then(setState).catch(() => {}) }, [uid])
  if (!state?.joined) return null // no application yet, so there is no final to open

  const approved = approvedByCriterion(clips).length
  const total = criteriaFor(trade).filter((c) => c.filmable).length

  async function decide(yes) {
    setBusy(true)
    setError('')
    try {
      setState(await portfolioClient.decide(uid, yes))
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }
  if (state.approvedAt) {
    return <span className="as-chip success"><Icon name="check" size={14} />Portfolio approved <button type="button" className="link xsmall" disabled={busy} onClick={() => decide(false)}>Undo</button></span>
  }
  return (
    <button type="button" className="btn success sm" disabled={busy || pending > 0 || approved < MIN_APPROVED_TASKS} title={error || (pending > 0 ? 'Decide on every clip first' : approved < MIN_APPROVED_TASKS ? `Approve at least ${MIN_APPROVED_TASKS} task${MIN_APPROVED_TASKS === 1 ? '' : 's'} first` : 'Lets the worker book the final assessment')} onClick={() => decide(true)}>
      <Icon name={error ? 'alert' : 'check'} size={16} />{error ? 'Not saved. Try again' : `Approve portfolio (${approved} of ${total} tasks)`}
    </button>
  )
}
