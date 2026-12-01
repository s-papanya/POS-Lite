import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, UNAUTHORIZED_EVENT } from '../../services/api'
import type { User } from '../../types/api'
import { Button, Loading } from '../../components/ui'
import { AuthContext } from './authContext'
import { LoginPage } from './LoginPage'

/** Shows the login page until a session exists, then renders the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // No connection at all: the session may still be valid, so don't show the login form.
  const [offline, setOffline] = useState(false)

  // State is only set when the request finishes (not synchronously), so this can run in an effect.
  const checkSession = useCallback(() => {
    api
      .get<{ user: User }>('/auth/me')
      .then(({ user }) => setUser(user))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 0) setOffline(true)
        else if (!(err instanceof ApiError && err.status === 401)) {
          setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด')
        }
      })
      .finally(() => setChecking(false))
  }, [])

  const retry = useCallback(() => {
    setChecking(true)
    setOffline(false)
    checkSession()
  }, [checkSession])

  useEffect(() => {
    checkSession()
    // Coming back online: check again automatically.
    window.addEventListener('online', retry)

    const onUnauthorized = () => setUser(null)
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
      window.removeEventListener('online', retry)
    }
  }, [checkSession, retry])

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
  if (offline && !user) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-3 px-4 text-center">
        <img src="/icons/icon-192.png" alt="" className="size-16 rounded-2xl" />
        <p className="text-lg font-semibold">ไม่มีการเชื่อมต่ออินเทอร์เน็ต</p>
        <p className="text-sm text-stone-500">ต่ออินเทอร์เน็ตแล้วแตะลองใหม่ ข้อมูลที่บันทึกไว้ยังอยู่ครบ</p>
        <Button onClick={retry}>ลองใหม่</Button>
      </main>
    )
  }
  return (
    <AuthContext.Provider value={value}>
      {user ? children : <LoginPage initialError={error} />}
    </AuthContext.Provider>
  )
}
