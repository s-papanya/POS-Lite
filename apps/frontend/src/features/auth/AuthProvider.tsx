import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, UNAUTHORIZED_EVENT } from '../../services/api'
import type { User } from '../../types/api'
import { Loading } from '../../components/ui'
import { AuthContext } from './authContext'
import { LoginPage } from './LoginPage'

/** Shows the login page until a session exists, then renders the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .get<{ user: User }>('/auth/me')
      .then(({ user }) => setUser(user))
      .catch((err: unknown) => {
        if (!(err instanceof ApiError && err.status === 401)) {
          setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด')
        }
      })
      .finally(() => setChecking(false))

    const onUnauthorized = () => setUser(null)
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const { user } = await api.post<{ user: User }>('/auth/login', { username, password })
    setError(null)
    setUser(user)
  }, [])

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {})
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout])

  if (checking) return <Loading />
  return (
    <AuthContext.Provider value={value}>
      {user ? children : <LoginPage initialError={error} />}
    </AuthContext.Provider>
  )
}
