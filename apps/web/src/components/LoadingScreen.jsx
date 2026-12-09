// Placeholder shaped like the worker Home, shown while auth, profile or clips load.
// Skeletons instead of "Loading…" so the screen doesn't jump when data arrives.
export default function LoadingScreen({ label = 'Loading' }) {
  return (
    <main className="page" aria-busy="true" aria-label={label}>
      <div className="stack">
        <div className="skeleton" style={{ height: 160, borderRadius: 'var(--radius-xl)' }} />
        <div className="skeleton" style={{ height: 200, borderRadius: 'var(--radius-lg)' }} />
        <div className="skeleton" style={{ height: 72, borderRadius: 'var(--radius-lg)' }} />
        <div className="skeleton" style={{ height: 72, borderRadius: 'var(--radius-lg)' }} />
      </div>
    </main>
  )
}
