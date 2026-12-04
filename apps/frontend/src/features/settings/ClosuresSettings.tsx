import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { StoreClosure } from '../../types/api'
import { Button, Card, ErrorText, Label } from '../../components/ui'
import { useStores } from '../stores/storesContext'
import { addDays, formatShortDate, todayISO } from '../../utils/format'

const rangeText = (c: StoreClosure) =>
  c.startDate === c.endDate ? formatShortDate(c.startDate) : `${formatShortDate(c.startDate)} – ${formatShortDate(c.endDate)}`

/** Planned days off (e.g. Songkran) for one store or all of them; no reminder to record on those days. */
export function ClosuresSettings() {
  const { activeStores } = useStores()
  const today = todayISO()
  const [storeId, setStoreId] = useState<'all' | number>('all')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data, reload } = useApi('closures-upcoming', () =>
    api.get<{ closures: StoreClosure[] }>('/store-closures', { from: today, to: addDays(today, 365) }),
  )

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

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (endDate < startDate) return setError('วันสุดท้ายต้องไม่ก่อนวันแรก')
    const storeIds = storeId === 'all' ? activeStores.map((s) => s.id) : [storeId]
    void run(() => api.post('/store-closures', { storeIds, startDate, endDate, note: note.trim() || null })).then((ok) => ok && setNote(''))
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-semibold">วันหยุดพิเศษ</h2>
        <p className="text-xs text-stone-500">
          เช่น หยุดสงกรานต์ วันที่ตั้งไว้จะไม่มีการเตือนให้บันทึก (บันทึกรายการได้ตามปกติ) ปิดร้านเฉพาะวันนี้กดได้ที่หน้าวันนี้
        </p>
      </div>
      {data && data.closures.length > 0 && (
        <ul className="divide-y divide-stone-100">
          {data.closures.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">{rangeText(c)}</span>
                <span className="block truncate text-stone-500">
                  {c.storeName}
                  {c.note ? ` · ${c.note}` : ''}
                </span>
              </span>
              <Button
                variant="ghost"
                className="shrink-0 px-2 py-1 text-sm"
                disabled={busy}
                onClick={() => window.confirm(`ลบวันหยุด ${c.storeName} ${rangeText(c)}?`) && void run(() => api.delete(`/store-closures/${c.id}`))}
              >
                ลบ
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSubmit} className="space-y-2">
        <Label text="ร้านที่หยุด">
          <select className="field" value={storeId} onChange={(e) => setStoreId(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
            <option value="all">ทุกร้าน</option>
            {activeStores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Label>
        <div className="grid grid-cols-2 gap-2">
          <Label text="ตั้งแต่">
            <input
              className="field"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value)
                if (endDate < e.target.value) setEndDate(e.target.value)
              }}
              required
            />
          </Label>
          <Label text="ถึง">
            <input className="field" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} required />
          </Label>
        </div>
        <Label text="หมายเหตุ (ไม่บังคับ)">
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="เช่น สงกรานต์" />
        </Label>
        <ErrorText message={error} />
        <Button type="submit" className="w-full" disabled={busy || activeStores.length === 0}>
          เพิ่มวันหยุด
        </Button>
      </form>
    </Card>
  )
}
