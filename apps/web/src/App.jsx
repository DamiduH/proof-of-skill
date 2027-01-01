import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, signOut, useAuth } from './lib/auth'
import { getProfile } from './lib/clips'
import { hasConsent } from './lib/consent'
import { setActiveTrade } from './lib/checklist'
import { saveLanguage, savedLanguage } from './lib/language'
import SignIn from './pages/SignIn'
import Setup from './pages/Setup'
import Consent from './pages/Consent'
import Home from './pages/Home'
import Record from './pages/Record'
import { workText } from './lib/workText'
import LoadFailed from './components/LoadFailed'
import LoadingScreen from './components/LoadingScreen'
const Assessor = lazy(() => import('./pages/Assessor'))
const AssessorCandidate = lazy(() => import('./pages/AssessorCandidate'))
const Officer = lazy(() => import('./pages/Officer'))
const OfficerApplication = lazy(() => import('./pages/OfficerApplication'))
const Final = lazy(() => import('./pages/Final'))
const Finals = lazy(() => import('./pages/Finals'))
const FinalMarking = lazy(() => import('./pages/FinalMarking'))
const AccessLog = lazy(() => import('./pages/AccessLog'))
const Tests = lazy(() => import('./pages/Tests'))
const TestCheck = lazy(() => import('./pages/TestCheck'))
const Privacy = lazy(() => import('./pages/Privacy'))
const DeleteData = lazy(() => import('./pages/DeleteData'))
const Certificate = lazy(() => import('./pages/Certificate'))
const YourRoute = lazy(() => import('./pages/YourRoute'))
const Profile = lazy(() => import('./pages/Profile'))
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
  const [loaded, setLoaded] = useState({ uid: null, profile: undefined, agreed: false, failed: false })

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([getProfile(user.uid), hasConsent(user.uid)])
      .then(([profile, agreed]) => { if (active) setLoaded({ uid: user.uid, profile, agreed, failed: false }) })
      .catch(() => { if (active) setLoaded({ uid: user.uid, profile: null, agreed: false, failed: true }) })
    return () => { active = false }
  }, [user])

  const profile = user && loaded.uid === user.uid ? loaded.profile : undefined
  const early = loaded.language || savedLanguage('si') // before there is a profile
  const activeLang = user ? profile?.language || early : 'en' // Sign in is in English

  useEffect(() => {
    document.documentElement.lang = activeLang
  }, [activeLang])
  // So the privacy policy and the delete page open in the worker's language next time.
  useEffect(() => { if (profile?.language) saveLanguage(profile.language) }, [profile?.language])

  if (loading || (user && profile === undefined)) return <LoadingScreen />
  if (!user) return <SignIn />

  const setProfile = (p) => setLoaded((was) => ({ ...was, uid: user.uid, profile: p }))
  const agree = (language) => {
    setLoaded((was) => ({ ...was, agreed: true, language }))
    window.scrollTo(0, 0) // the next screen can have the same address, and the button was at the bottom
  }
  // Every page that takes a worker's details, voice or video needs their agreement to the current text first.
  // When their account could not be read, they are not asked to start over.
  const withConsent = (page) => {
    if (loaded.failed) return <LoadFailed lang={early} onRetry={() => window.location.reload()} onLeave={signOut} leaveLabel={workText(early).home.signOut} leaveIcon="logout" />
    return loaded.agreed ? page : <Consent language={profile?.language || early} hasData={Boolean(profile)} onAgreed={agree} />
  }
  const forWorker = (page) => (profile || loaded.failed ? withConsent(page) : <Navigate to="/setup" replace />)
  setActiveTrade(profile?.trade)
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/setup" element={withConsent(<Setup profile={profile} language={early} onSaved={setProfile} />)} />
        <Route path="/route" element={forWorker(<YourRoute profile={profile} />)} />
        <Route path="/profile" element={forWorker(<Profile profile={profile} />)} />
        <Route path="/letter" element={forWorker(<Letter profile={profile} />)} />
        <Route path="/test" element={forWorker(<KnowledgeTest profile={profile} />)} />
        <Route path="/assessor" element={<Assessor />} />
        <Route path="/assessor/:uid" element={<AssessorCandidate />} />
        <Route path="/final" element={forWorker(<Final profile={profile} />)} />
        <Route path="/finals" element={<Finals />} />
        <Route path="/finals/:id" element={<FinalMarking />} />
        <Route path="/tests" element={<Tests />} />
        <Route path="/tests/:uid" element={<TestCheck />} />
        <Route path="/access-log" element={<AccessLog />} />
        <Route path="/officer" element={<Officer />} />
        <Route path="/officer/:uid" element={<OfficerApplication />} />
        <Route path="/export/:uid" element={<Export />} />
        <Route path="/demo" element={forWorker(<Demo profile={profile} />)} />
        <Route path="/record" element={forWorker(<Record profile={profile} />)} />
        <Route path="/" element={forWorker(<Home profile={profile} />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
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
