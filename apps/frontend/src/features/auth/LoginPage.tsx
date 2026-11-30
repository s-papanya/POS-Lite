import { useState, type FormEvent } from 'react'
import { Button, Card, ErrorText, Label } from '../../components/ui'
import { useAuth } from './authContext'

export function LoginPage({ initialError }: { initialError?: string | null }) {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(username, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <div className="mb-6 text-center">
        <p className="text-3xl font-bold text-brand">POS-Lite</p>
        <p className="mt-1 text-stone-500">บันทึกรายรับรายจ่ายของร้าน</p>
      </div>
      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <Label text="ชื่อผู้ใช้">
            <input
              className="field"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </Label>
          <Label text="รหัสผ่าน">
            <input
              className="field"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Label>
          <ErrorText message={error} />
          <Button type="submit" className="w-full py-3 text-lg" disabled={busy}>
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-stone-500">ระบบจะจำการเข้าสู่ระบบไว้ 30 วัน</p>
    </main>
  )
}
