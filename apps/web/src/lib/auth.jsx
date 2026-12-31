import { createContext, useContext, useEffect, useState } from 'react'
import { onIdTokenChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth'
import { auth, googleProvider } from './firebase'

const AuthContext = createContext({ user: null, claims: {}, loading: true })

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, claims: {}, loading: true })

  useEffect(
    () =>
      onIdTokenChanged(auth, async (user) => {
        if (!user) return setState({ user: null, claims: {}, loading: false })
        // No connection: go on without the claims, so the app can say so instead of loading forever.
        const claims = await user.getIdTokenResult().then((r) => r.claims, () => ({}))
        setState({ user, claims, loading: false })
      }),
    [],
  )

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

/** Dev-only screen previews: a fixed fake user, nothing signed in. */
export function PreviewAuthProvider({ user, children }) {
  return <AuthContext.Provider value={{ user, claims: {}, loading: false }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export async function signIn() {
  const cred = await signInWithPopup(auth, googleProvider)
  // Pick up custom claims (role=authenticated for Supabase, app_role=assessor) set by scripts/set-claims.mjs
  await cred.user.getIdToken(true)
  return cred.user
}

export const signOut = () => fbSignOut(auth)

/** Re-fetch the token so newly set claims apply without signing out. */
export const refreshClaims = () => auth.currentUser?.getIdToken(true)
