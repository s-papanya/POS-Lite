import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import { Button, Card, ErrorText, Label } from '../../components/ui'
import { useAuth } from '../auth/authContext'

/** Own account: change password and log out. Available to every user. */
export function AccountSettings() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 6) return setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร')
    setBusy(true)
    try {
      await api.post('/auth/password', { currentPassword, newPassword })
      setDone(true)
      setOpen(false)
      setCurrentPassword('')
      setNewPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เปลี่ยนไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-stone-600">
          เข้าสู่ระบบเป็น <span className="font-medium text-stone-900">{user?.displayName}</span>
          {user?.role === 'admin' ? ' (ผู้ดูแล)' : ''}
        </span>
        <Button variant="secondary" onClick={logout}>
          ออกจากระบบ
        </Button>
      </div>
      {done && <p role="status" className="text-sm text-income">เปลี่ยนรหัสผ่านแล้ว</p>}
      {open ? (
        <form onSubmit={onSubmit} className="space-y-3">
          <Label text="รหัสผ่านเดิม">
            <input className="field" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </Label>
          <Label text="รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)">
            <input className="field" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </Label>
          <ErrorText message={error} />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={busy}>
              เปลี่ยนรหัสผ่าน
            </Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              ยกเลิก
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => { setOpen(true); setDone(false) }}>
          เปลี่ยนรหัสผ่าน
        </Button>
      )}
    </Card>
  )
}
