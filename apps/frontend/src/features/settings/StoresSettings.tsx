import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Store } from '../../types/api'
import { Button, Card, ErrorText } from '../../components/ui'
import { useStores } from '../stores/storesContext'

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

/** Tap a day to switch it on or off; used by the LINE reminder to skip days off. */
function OpenDays({ store, disabled, onChange }: { store: Store; disabled: boolean; onChange: (days: number[]) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`วันเปิดร้าน ${store.name}`}>
      <span className="mr-1 text-xs text-stone-500">วันเปิด</span>
      {WEEKDAYS.map((label, day) => {
        const open = store.openWeekdays.includes(day)
        return (
          <button
            key={day}
            type="button"
            aria-pressed={open}
            aria-label={`${label} ${open ? 'เปิด' : 'หยุด'}`}
            disabled={disabled}
            onClick={() => onChange(open ? store.openWeekdays.filter((d) => d !== day) : [...store.openWeekdays, day])}
            className={`size-8 rounded-full border text-xs font-medium transition ${
              open ? 'border-brand bg-brand-soft text-brand-dark' : 'border-stone-300 bg-white text-stone-400 line-through'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function StoresSettings() {
  const { stores, reload } = useStores()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => {
      await api.post('/stores', { name: name.trim() })
      setName('')
    })
  }

  function rename(store: Store) {
    const next = window.prompt('ชื่อร้านใหม่', store.name)?.trim()
    if (next && next !== store.name) run(() => api.patch(`/stores/${store.id}`, { name: next }))
  }

  function toggle(store: Store) {
    if (store.isActive && !window.confirm(`ปิดร้าน "${store.name}"? ข้อมูลเดิมยังอยู่และเปิดกลับได้`)) return
    run(() => api.patch(`/stores/${store.id}`, { isActive: !store.isActive }))
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">ร้านค้า</h2>
      <p className="text-xs text-stone-500">วันเปิดร้านใช้กับการเตือนให้บันทึก (ไม่เตือนในวันหยุด) บันทึกรายการในวันหยุดได้ตามปกติ</p>
      <ul className="divide-y divide-stone-100">
        {stores.map((s) => (
          <li key={s.id} className="space-y-1.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className={`min-w-0 truncate ${s.isActive ? '' : 'text-stone-400 line-through'}`}>{s.name}</span>
              <span className="flex shrink-0 gap-1">
                <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => rename(s)} disabled={busy}>
                  แก้ชื่อ
                </Button>
                <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => toggle(s)} disabled={busy}>
                  {s.isActive ? 'ปิดร้าน' : 'เปิดร้าน'}
                </Button>
              </span>
            </div>
            {s.isActive && (
              <OpenDays store={s} disabled={busy} onChange={(openWeekdays) => run(() => api.patch(`/stores/${s.id}`, { openWeekdays }))} />
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={onAdd} className="flex gap-2">
        <input
          className="field"
          placeholder="ชื่อร้านใหม่"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
        />
        <Button type="submit" className="shrink-0" disabled={busy || !name.trim()}>
          เพิ่มร้าน
        </Button>
      </form>
      <ErrorText message={error} />
    </Card>
  )
}
