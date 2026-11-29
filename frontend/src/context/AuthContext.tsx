import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStorage } from '../lib/api'
import type { AuthResult, User } from '../types'
import { AuthContext, type AuthState } from './contexts'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => tokenStorage.get() !== null)

  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  // Token expirado em qualquer chamada autenticada -> desloga.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  // Ao abrir o site, confere se o token salvo ainda vale.
  useEffect(() => {
    if (!tokenStorage.get()) return
    let active = true
    api
      .me()
      .then((me) => active && setUser(me))
      .catch(() => active && logout())
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [logout])

  const handleAuth = useCallback(({ token, user: authUser }: AuthResult) => {
    tokenStorage.set(token)
    setUser(authUser)
    return authUser
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      login: async (email, password) => handleAuth(await api.login({ email, password })),
      register: async (input) => handleAuth(await api.register(input)),
      logout,
    }),
    [user, loading, handleAuth, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

