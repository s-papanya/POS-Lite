import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Store, StoreClosure } from '../../types/api'
import { Card, ErrorText } from '../../components/ui'
import { formatShortDate } from '../../utils/format'
import { useStores } from './storesContext'

const WEEKDAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']

/** 0 = Sunday … 6 = Saturday for a "YYYY-MM-DD" date. */
function weekdayOf(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

const rangeText = (c: StoreClosure) =>
  c.startDate === c.endDate ? formatShortDate(c.startDate) : `${formatShortDate(c.startDate)} – ${formatShortDate(c.endDate)}`

function StoreRow({ store, date, closure, onChange }: { store: Store; date: string; closure?: StoreClosure; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const weeklyOff = !store.openWeekdays.includes(weekdayOf(date))

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  function reopen(c: StoreClosure) {
    if (c.startDate !== c.endDate && !window.confirm(`ยกเลิกวันหยุดของ ${store.name} ทั้งช่วง ${rangeText(c)}?`)) return
    void run(() => api.delete(`/store-closures/${c.id}`))
  }

  let status: string
  let action
  if (closure) {
    status = `🌙 ${store.name} ปิด${closure.startDate === closure.endDate ? '' : ` (${rangeText(closure)})`}${closure.note ? ` · ${closure.note}` : ''}`
    action = (
      <button type="button" disabled={busy} onClick={() => reopen(closure)} className="shrink-0 text-sm font-medium text-brand">
        ยกเลิก (ร้านเปิด)
      </button>
    )
  } else if (weeklyOff) {
    status = `🌙 ${store.name} หยุดประจำวัน${WEEKDAY_NAMES[weekdayOf(date)]}`
    action = (
      <Link to="/settings" className="shrink-0 text-sm text-stone-500 underline">
        ตั้งวันเปิด
      </Link>
    )
  } else {
    status = `🟢 ${store.name} เปิด`
    action = (
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => api.post('/store-closures', { storeIds: [store.id], startDate: date, endDate: date }))}
        className="shrink-0 rounded-lg border border-stone-300 px-2.5 py-1 text-sm font-medium text-stone-700"
      >
        ปิดร้านวันนี้
      </button>
    )
  }

  return (
    <li className="py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm">{status}</span>
        {action}
      </div>
      <ErrorText message={error} />
    </li>
  )
}

/**
 * Whether each store is open on `date`, with "ปิดร้านวันนี้" to tick a day off. Closed days get no
 * LINE reminder to record; entries can still be recorded.
 */
export function StoreDayStatus({ date }: { date: string }) {
  const { selectedStoreId, activeStores } = useStores()
  const { data, reload } = useApi(`closures:${date}`, () =>
    api.get<{ closures: StoreClosure[] }>('/store-closures', { from: date, to: date }),
  )
  const stores = selectedStoreId === undefined ? activeStores : activeStores.filter((s) => s.id === selectedStoreId)
  if (!data || stores.length === 0) return null

  return (
    <Card className="py-2">
      <ul className="divide-y divide-stone-100">
        {stores.map((s) => (
          <StoreRow key={s.id} store={s} date={date} closure={data.closures.find((c) => c.storeId === s.id)} onChange={reload} />
        ))}
      </ul>
    </Card>
  )
}
