const LABELS = { covered: 'Covered', weak: 'Weak', missing: 'Missing', approved: 'Approved', rejected: 'Rejected' }

export default function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{LABELS[status] || status}</span>
}
