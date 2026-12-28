import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { getProfile } from './lib/clips'
import { hasConsent } from './lib/consent'
import { setActiveTrade } from './lib/checklist'
import SignIn from './pages/SignIn'
import Setup from './pages/Setup'
import Consent from './pages/Consent'
import Home from './pages/Home'
import Record from './pages/Record'
import LoadingScreen from './components/LoadingScreen'
const Assessor = lazy(() => import('./pages/Assessor'))
const AssessorCandidate = lazy(() => import('./pages/AssessorCandidate'))
const Export = lazy(() => import('./pages/Export'))
const Demo = lazy(() => import('./pages/Demo'))
const DesignSystem = lazy(() => import('./pages/DesignSystem'))
// Dev-only screen previews; the build drops this import.
const Preview = import.meta.env.DEV ? lazy(() => import('./pages/Preview')) : null

// Each new screen starts at the top (the router keeps the old scroll position otherwise).
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function Routed() {
  const { user, loading } = useAuth()
  const [loaded, setLoaded] = useState({ uid: null, profile: undefined, agreed: false })

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([getProfile(user.uid).catch(() => null), hasConsent(user.uid).catch(() => false)])
      .then(([profile, agreed]) => { if (active) setLoaded({ uid: user.uid, profile, agreed }) })
    return () => { active = false }
  }, [user])

  const profile = user && loaded.uid === user.uid ? loaded.profile : undefined
  const activeLang = profile?.language || 'en'

  useEffect(() => {
    document.documentElement.lang = activeLang
  }, [activeLang])

  if (loading || (user && profile === undefined)) return <LoadingScreen />
  if (!user) return <SignIn />

  const setProfile = (p) => setLoaded((was) => ({ ...was, uid: user.uid, profile: p }))
  const needsSetup = !profile
  // Filming, and the pages that lead to it, need the worker's agreement to the current text first.
  const withConsent = (page) =>
    loaded.agreed ? page : <Consent language={activeLang} onAgreed={() => setLoaded((was) => ({ ...was, agreed: true }))} />
  setActiveTrade(profile?.trade)
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/setup" element={<Setup onSaved={setProfile} />} />
        <Route path="/assessor" element={<Assessor />} />
        <Route path="/assessor/:uid" element={<AssessorCandidate />} />
        <Route path="/export/:uid" element={<Export />} />
        <Route path="/demo" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<Demo profile={profile} />)} />
        <Route path="/record" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<Record profile={profile} />)} />
        <Route path="/" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<Home profile={profile} />)} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Design-system reference; no sign-in so it can be opened on any phone. */}
          <Route path="/design" element={<Suspense fallback={null}><DesignSystem /></Suspense>} />
          {Preview && <Route path="/preview/:screen?" element={<Suspense fallback={null}><Preview /></Suspense>} />}
          <Route path="*" element={<Routed />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
