import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

const RATIO = 4 / 5 // width / height of the crop
const OUT_HEIGHT = 500

/** The crop in picture pixels, kept inside the picture. x and y are its centre, size its height, all 0..1. */
function cropRect({ x, y, size }, width, height) {
  const h = Math.min(height * size, width / RATIO)
  const w = h * RATIO
  return { w, h, left: Math.min(Math.max(x * width - w / 2, 0), width - w), top: Math.min(Math.max(y * height - h / 2, 0), height - h) }
}

/**
 * An officer cuts the face out of the NIC photo by hand, in the browser. No face detection.
 * Only this crop goes to the final's assessors. `load` gives a link to the NIC photo; `onSave` gets a JPEG blob.
 */
export default function FaceCrop({ load, savedAt, busy, onSave }) {
  const [src, setSrc] = useState('')
  const [box, setBox] = useState({ x: 0.2, y: 0.5, size: 0.5 })
  const [dims, setDims] = useState(null)
  const [error, setError] = useState('')
  const imgRef = useRef(null)
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])

  async function open() {
    setError('')
    try {
      // As a blob, so the canvas may read it back.
      const res = await fetch((await load()).url)
      if (!res.ok) throw new Error()
      setSrc(URL.createObjectURL(await res.blob()))
    } catch {
      setError('The photo could not be opened. Please try again.')
    }
  }
  function save() {
    const r = cropRect(box, dims.w, dims.h)
    const canvas = document.createElement('canvas')
    canvas.height = OUT_HEIGHT
    canvas.width = OUT_HEIGHT * RATIO
    canvas.getContext('2d').drawImage(imgRef.current, r.left, r.top, r.w, r.h, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(async (blob) => { if (blob && (await onSave(blob))) setSrc('') }, 'image/jpeg', 0.9)
  }
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect()
    setBox((v) => ({ ...v, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }))
  }
  const slider = (key, label, min, max) => (
    <label>{label}<input type="range" min={min} max={max} step="0.01" value={box[key]} onChange={(e) => setBox((v) => ({ ...v, [key]: Number(e.target.value) }))} /></label>
  )
  const r = dims && cropRect(box, dims.w, dims.h)

  return (
    <section className="as-block">
      <div className="as-block-head">
        <h3 className="section-label">Face photo for the final</h3>
        {savedAt && <span className="pill pill-approved">Saved</span>}
      </div>
      <p className="small muted">The two assessors compare this photo with the worker. They never see the card itself.</p>
      {error && <p className="as-warn small" role="alert"><Icon name="alert" size={16} />{error}</p>}
      {!src ? (
        <button type="button" className="btn secondary sm of-listen" disabled={busy} onClick={open}><Icon name="user" size={16} />{savedAt ? 'Crop again' : 'Crop the face'}</button>
      ) : (
        <div className="as-form">
          <p className="as-form-label">Click the face, then set the size. Leave out all text.</p>
          <div className="fc-stage" onClick={move}>
            <img ref={imgRef} src={src} alt="National Identity Card" onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
            {r && <span className="fc-box" style={{ left: `${(r.left / dims.w) * 100}%`, top: `${(r.top / dims.h) * 100}%`, width: `${(r.w / dims.w) * 100}%`, height: `${(r.h / dims.h) * 100}%` }} />}
          </div>
          <div className="fc-sliders">{slider('x', 'Left or right', 0, 1)}{slider('y', 'Up or down', 0, 1)}{slider('size', 'Size', 0.1, 1)}</div>
          <div className="as-form-row">
            <button type="button" className="link small" onClick={() => setSrc('')}>Cancel</button>
            <button type="button" className="btn success sm" disabled={busy || !dims} onClick={save}><Icon name="check" size={16} />{busy ? 'Saving…' : 'Save the face photo'}</button>
          </div>
        </div>
      )}
    </section>
  )
}
