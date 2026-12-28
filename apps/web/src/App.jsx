import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { getProfile } from './lib/clips'
import { hasConsent } from './lib/consent'
import { setActiveTrade } from './lib/checklist'
import { saveLanguage, savedLanguage } from './lib/language'
import SignIn from './pages/SignIn'
import Setup from './pages/Setup'
import Consent from './pages/Consent'
import Home from './pages/Home'
import Record from './pages/Record'
import LoadingScreen from './components/LoadingScreen'
const Assessor = lazy(() => import('./pages/Assessor'))
const AssessorCandidate = lazy(() => import('./pages/AssessorCandidate'))
const Officer = lazy(() => import('./pages/Officer'))
const OfficerApplication = lazy(() => import('./pages/OfficerApplication'))
const Final = lazy(() => import('./pages/Final'))
const Finals = lazy(() => import('./pages/Finals'))
const FinalMarking = lazy(() => import('./pages/FinalMarking'))
const Privacy = lazy(() => import('./pages/Privacy'))
const DeleteData = lazy(() => import('./pages/DeleteData'))
const Certificate = lazy(() => import('./pages/Certificate'))
const YourRoute = lazy(() => import('./pages/YourRoute'))
const Letter = lazy(() => import('./pages/Letter'))
const KnowledgeTest = lazy(() => import('./pages/KnowledgeTest'))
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
  // So sign-in, the privacy policy and the delete page open in the worker's language next time.
  useEffect(() => { if (profile?.language) saveLanguage(profile.language) }, [profile?.language])

  if (loading || (user && profile === undefined)) return <LoadingScreen />
  if (!user) return <SignIn />

  const setProfile = (p) => setLoaded((was) => ({ ...was, uid: user.uid, profile: p }))
  const needsSetup = !profile
  // Every page that takes a worker's details, voice or video needs their agreement to the current text first.
  const withConsent = (page) =>
    loaded.agreed ? page : <Consent language={profile?.language || savedLanguage()} onAgreed={(language) => setLoaded((was) => ({ ...was, agreed: true, language }))} />
  setActiveTrade(profile?.trade)
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/setup" element={withConsent(<Setup profile={profile} language={loaded.language} onSaved={setProfile} />)} />
        <Route path="/route" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<YourRoute profile={profile} />)} />
        <Route path="/letter" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<Letter profile={profile} />)} />
        <Route path="/test" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<KnowledgeTest profile={profile} />)} />
        <Route path="/assessor" element={<Assessor />} />
        <Route path="/assessor/:uid" element={<AssessorCandidate />} />
        <Route path="/final" element={needsSetup ? <Navigate to="/setup" /> : withConsent(<Final profile={profile} />)} />
        <Route path="/finals" element={<Finals />} />
        <Route path="/finals/:id" element={<FinalMarking />} />
        <Route path="/officer" element={<Officer />} />
        <Route path="/officer/:uid" element={<OfficerApplication />} />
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
          {/* The page a certificate's QR code opens: no sign-in. */}
          <Route path="/check/:code" element={<Suspense fallback={null}><Certificate /></Suspense>} />
          {/* Public, so anyone can read it before signing in. */}
          <Route path="/privacy" element={<Suspense fallback={null}><Privacy /></Suspense>} />
          {/* Outside the consent check: someone who says no can still delete their account. */}
          <Route path="/delete-my-data" element={<Suspense fallback={null}><DeleteData /></Suspense>} />
          {Preview && <Route path="/preview/:screen?" element={<Suspense fallback={null}><Preview /></Suspense>} />}
          <Route path="*" element={<Routed />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
