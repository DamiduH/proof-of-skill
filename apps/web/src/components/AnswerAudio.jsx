import { useState } from 'react'
import { usePlaybackLink } from '../lib/usePlaybackLink'
import Icon from './Icon'

/** A spoken test answer. Its link is fetched when someone presses Listen. `text`: { listen, opening, failed, label }. */
export default function AnswerAudio({ id, load, text }) {
  const [open, setOpen] = useState(false)
  const { url, reload, videoProps } = usePlaybackLink(open && { docId: id }, load)
  if (url) return <audio className="of-audio" {...videoProps} controls autoPlay aria-label={text.label} />
  const loading = open && url === undefined
  return (
    <button type="button" className="btn secondary sm of-listen" disabled={loading} onClick={() => (open ? reload() : setOpen(true))}>
      <Icon name="volume" size={16} />{loading ? text.opening : open ? text.failed : text.listen}
    </button>
  )
}
