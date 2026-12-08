import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { getProfile } from '../lib/clips'
import { checklist, findCriterion, t } from '../lib/checklist'

// STUB: plain text PDF grouped by unit. TODO (Antigravity): match TVEC's evidence portfolio
// format (cover page, candidate details, unit/element tables, assessor sign-off, Sinhala font).
// Units export as soon as they have approved evidence; the worker doesn't wait for all of them.
export default function Export() {
  const { uid } = useParams()
  const [clips, setClips] = useState(null)
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = query(collection(db, 'clips'), where('uid', '==', uid), where('status', '==', 'submitted'))
    getDocs(q)
      .then((s) => setClips(s.docs.map((d) => ({ docId: d.id, ...d.data() })).filter((c) => c.decision?.status === 'approved')))
      .catch((e) => setError(e.message))
    getProfile(uid).then(setProfile).catch(() => {})
  }, [uid])

  async function download() {
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    let y = 20
    const line = (text, size = 10, gap = 6) => {
      pdf.setFontSize(size)
      for (const part of pdf.splitTextToSize(String(text), 180)) {
        if (y > 280) { pdf.addPage(); y = 20 }
        pdf.text(part, 15, y)
        y += gap
      }
    }
    line('Evidence Portfolio - Recognition of Prior Learning', 16, 9)
    line(`${t(checklist.trade.name, 'en')} - NVQ Level ${checklist.trade.nvq_level}`, 12, 7)
    line(`Candidate: ${profile?.name || uid}`)
    line(`Generated: ${new Date().toLocaleString()}`)
    line(`Checklist basis: ${checklist.source.basis}. Pre-assessment only; the NVQ assessor decides.`, 9)
    y += 4
    for (const u of checklist.units) {
      const unitClips = clips.filter((c) => c.unitId === u.id)
      if (!unitClips.length) continue
      line(`${u.id}  ${t(u.title, 'en')}`, 13, 8)
      for (const c of unitClips) {
        line(`${c.criterionId}: ${findCriterion(c.criterionId)?.text || ''}`, 10)
        const ts = c.recordedAt?.toDate?.().toISOString() || ''
        line(`  Recorded ${ts} | ${c.source === 'in-app' ? 'Recorded in app' : 'Uploaded: not verified'} | Area ${c.gpsArea?.label || '-'}`, 8, 5)
        line(`  SHA-256 ${c.sha256}`, 8, 5)
        for (const m of c.analysis?.matches || []) line(`  ${m.start}-${m.end} ${m.criterion_id}: ${m.evidence}`, 8, 5)
        line(`  Assessor: approved ${c.decision.at}`, 8, 7)
      }
      y += 3
    }
    pdf.save(`portfolio-${uid.slice(0, 6)}.pdf`)
  }

  if (error) return <main className="page"><p className="warn">{error}</p></main>
  if (!clips) return <main className="page"><p>Loading…</p></main>
  const units = new Set(clips.map((c) => c.unitId))

  return (
    <main className="page">
      <Link to="/assessor">← Assessor</Link>
      <h1>Export portfolio</h1>
      <p>{clips.length} approved clip(s) across {units.size} unit(s).</p>
      <button className="btn" disabled={!clips.length} onClick={download}>Download PDF</button>
    </main>
  )
}
