import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { getProfile } from './lib/clips'
import { setActiveTrade } from './lib/checklist'
import SignIn from './pages/SignIn'
import Setup from './pages/Setup'
import Home from './pages/Home'
import Record from './pages/Record'
const Assessor = lazy(() => import('./pages/Assessor'))
const Export = lazy(() => import('./pages/Export'))
const Demo = lazy(() => import('./pages/Demo'))

function Routed() {
  const { user, loading } = useAuth()
  const [profile, setProfile] = useState(undefined)

  useEffect(() => {
    if (!user) return setProfile(undefined)
    getProfile(user.uid).then(setProfile).catch(() => setProfile(null))
  }, [user])

  if (loading || (user && profile === undefined)) return <main className="page center"><p>Loading…</p></main>
  if (!user) return <SignIn />

  const needsSetup = !profile
  setActiveTrade(profile?.trade)
  return (
    <Suspense fallback={<main className="page"><p>Loading…</p></main>}>
    <Routes>
      <Route path="/setup" element={<Setup onSaved={setProfile} />} />
      <Route path="/assessor" element={<Assessor />} />
      <Route path="/export/:uid" element={<Export />} />
      <Route path="/demo" element={needsSetup ? <Navigate to="/setup" /> : <Demo profile={profile} />} />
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
        <Routed />
      </BrowserRouter>
    </AuthProvider>
  )
}
