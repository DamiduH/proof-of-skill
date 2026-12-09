import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { getProfile } from './lib/clips'
import SignIn from './pages/SignIn'
import Setup from './pages/Setup'
import Home from './pages/Home'
import Record from './pages/Record'
import LoadingScreen from './components/LoadingScreen'
const Assessor = lazy(() => import('./pages/Assessor'))
const Export = lazy(() => import('./pages/Export'))
const DesignSystem = lazy(() => import('./pages/DesignSystem'))

function Routed() {
  const { user, loading } = useAuth()
  const [profile, setProfile] = useState(undefined)

  useEffect(() => {
    if (!user) return setProfile(undefined)
    getProfile(user.uid).then(setProfile).catch(() => setProfile(null))
  }, [user])

  if (loading || (user && profile === undefined)) return <LoadingScreen />
  if (!user) return <SignIn />

  const needsSetup = !profile
  return (
    <Suspense fallback={<LoadingScreen />}>
    <Routes>
      <Route path="/setup" element={<Setup onSaved={setProfile} />} />
      <Route path="/assessor" element={<Assessor />} />
      <Route path="/export/:uid" element={<Export />} />
      <Route path="/record" element={needsSetup ? <Navigate to="/setup" /> : <Record profile={profile} />} />
      <Route path="/" element={needsSetup ? <Navigate to="/setup" /> : <Home profile={profile} />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Design-system reference; no sign-in so it can be opened on any phone. */}
          <Route path="/design" element={<Suspense fallback={null}><DesignSystem /></Suspense>} />
          <Route path="*" element={<Routed />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
