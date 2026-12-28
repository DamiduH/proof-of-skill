import { workText } from '../lib/workText'

/** `labels`: the words to use instead of the worker's, for the assessor's pages. */
export default function StatusPill({ status, lang = 'en', labels }) {
  return <span className={`pill pill-${status}`}>{(labels || workText(lang).status)[status] || status}</span>
}
