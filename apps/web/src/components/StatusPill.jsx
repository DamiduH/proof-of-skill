const LABELS = {
  covered: 'Covered',
  weak: 'Weak',
  missing: 'Missing',
  approved: 'Approved',
  rejected: 'Rejected',
  pending: 'In review',
  mixed: 'Partly approved',
  draft: 'Not sent',
  submitted: 'With assessor',
}

export default function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{LABELS[status] || status}</span>
}
