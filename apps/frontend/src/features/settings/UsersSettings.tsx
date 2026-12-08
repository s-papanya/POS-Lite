import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { ManagedUser, Role } from '../../types/api'
import { Button, Card, ErrorText, Label, Loading, Segmented } from '../../components/ui'
import { useAuth } from '../auth/authContext'

const roleLabel: Record<Role, string> = { admin: 'ผู้ดูแล', member: 'ผู้ใช้' }

export function UsersSettings() {
  const { user: me } = useAuth()
  const { data, error: loadError, reload } = useApi('users', () => api.get<{ users: ManagedUser[] }>('/users'))
  const [adding, setAdding] = useState(false)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      reload()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สำเร็จ')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) return setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
    if (!/^[a-zA-Z0-9._-]+$/.test(username.trim())) return setError('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9 และ . _ -')
    const ok = await run(() =>
      api.post('/users', { username: username.trim(), displayName: displayName.trim() || username.trim(), password, role }),
    )
    if (ok) {
      setAdding(false)
      setUsername('')
      setDisplayName('')
      setPassword('')
      setRole('member')
    }
  }

  function resetPassword(u: ManagedUser) {
    const next = window.prompt(`รหัสผ่านใหม่ของ "${u.displayName}" (อย่างน้อย 6 ตัวอักษร)`)
    if (next === null) return
    if (next.length < 6) return setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
    run(() => api.patch(`/users/${u.id}`, { password: next }))
  }

  function toggleActive(u: ManagedUser) {
    if (u.isActive && !window.confirm(`ปิดบัญชี "${u.displayName}"? จะเข้าสู่ระบบไม่ได้จนกว่าจะเปิดใหม่`)) return
    run(() => api.patch(`/users/${u.id}`, { isActive: !u.isActive }))
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-semibold">ผู้ใช้</h2>
        <p className="text-xs text-stone-500">ผู้ใช้ทั่วไปบันทึกรายการและดูรายงานได้ · ผู้ดูแลจัดการร้าน ตั้งค่า และบัญชีได้ด้วย</p>
      </div>
      <ErrorText message={loadError} />
      {!data && !loadError && <Loading />}
      {data && (
        <ul className="divide-y divide-stone-100">
          {data.users.map((u) => (
            <li key={u.id} className="py-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`min-w-0 ${u.isActive ? '' : 'text-stone-400 line-through'}`}>
                  <span className="block truncate font-medium">{u.displayName}</span>
                  <span className="block truncate text-xs text-stone-500">
                    {u.username} · {roleLabel[u.role]}
                    {u.id === me?.id ? ' (คุณ)' : ''}
                    {u.onTimeCount > 0 ? ` · บันทึกตรงเวลาเดือนนี้ ${u.onTimeCount} ครั้ง` : ''}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => resetPassword(u)} disabled={busy}>
                    รหัสผ่าน
                  </Button>
                  {u.id !== me?.id && (
                    <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => toggleActive(u)} disabled={busy}>
                      {u.isActive ? 'ปิดบัญชี' : 'เปิดบัญชี'}
                    </Button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <form onSubmit={onAdd} className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <div className="grid grid-cols-2 gap-3">
            <Label text="ชื่อผู้ใช้ (ใช้ล็อกอิน)">
              <input className="field" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} required maxLength={50} />
            </Label>
            <Label text="ชื่อที่แสดง">
              <input className="field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="เช่น แม่" maxLength={100} />
            </Label>
          </div>
          <Label text="รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)">
            <input className="field" type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Label>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: 'member', label: 'ผู้ใช้ทั่วไป' },
              { value: 'admin', label: 'ผู้ดูแล' },
            ]}
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={busy}>
              สร้างบัญชี
            </Button>
            <Button type="button" variant="secondary" onClick={() => setAdding(false)} disabled={busy}>
              ยกเลิก
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" className="w-full" onClick={() => setAdding(true)}>
          + เพิ่มผู้ใช้
        </Button>
      )}
      <ErrorText message={error} />
    </Card>
  )
}
