import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Category, FixedCost } from '../../types/api'
import { Button, Card, ErrorText, Loading } from '../../components/ui'
import { formatMoney, formatShortDate, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'
import { FixedCostForm } from './FixedCostForm'
import { useCategories } from '../categories/useCategories'

function periodLabel(f: FixedCost) {
  if (f.period === 'percent_of_sales') return 'ของยอดขาย'
  if (f.period === 'monthly') return 'ต่อเดือน'
  return f.openDaysOnly ? 'ต่อวันที่เปิดร้าน' : 'ต่อวัน (ทุกวัน)'
}

function FixedCostsCard({ categories }: { categories: Category[] }) {
  const { selectedStoreId, activeStores } = useStores()
  // null = list only, 'new' = add form, number = editing that id
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const { data, error, reload } = useApi(`fixed-costs:${selectedStoreId ?? 'all'}`, () =>
    api.get<{ fixedCosts: FixedCost[] }>('/fixed-costs', { storeId: selectedStoreId }),
  )
  const today = todayISO()

  const done = () => {
    setEditing(null)
    reload()
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-semibold">ค่าใช้จ่ายประจำ</h2>
        <p className="text-sm text-stone-500">
          เช่น ค่าแรงลูกจ้าง หรือค่าเช่าที่คิดเป็น % ของยอดขาย ระบบจะหักออกจากกำไรของแต่ละวันให้อัตโนมัติ
          ไม่ต้องบันทึกซ้ำในหน้าบันทึก
        </p>
      </div>
      <ErrorText message={error} />
      {!data && !error && <Loading />}
      {data && (
        <ul className="space-y-2">
          {data.fixedCosts.map((f) =>
            editing === f.id ? (
              <li key={f.id}>
                <FixedCostForm categories={categories} initial={f} onDone={done} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => setEditing(f.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border border-stone-200 px-3 py-2 text-left ${
                    f.endDate && f.endDate < today ? 'opacity-50' : ''
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{f.name}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {f.storeName} · {f.categoryName} · ตั้งแต่ {formatShortDate(f.startDate)}
                      {f.endDate ? ` ถึง ${formatShortDate(f.endDate)}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {f.period === 'percent_of_sales' ? `${Number(f.rate)}%` : formatMoney(f.amount ?? '0')}
                    <span className="block text-xs text-stone-500">{periodLabel(f)}</span>
                  </span>
                </button>
              </li>
            ),
          )}
          {data.fixedCosts.length === 0 && editing !== 'new' && (
            <li className="text-sm text-stone-500">ยังไม่มีค่าใช้จ่ายประจำ</li>
          )}
        </ul>
      )}
      {editing === 'new' ? (
        <FixedCostForm categories={categories} onDone={done} onCancel={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" className="w-full" onClick={() => setEditing('new')} disabled={activeStores.length === 0}>
          + เพิ่มค่าใช้จ่ายประจำ
        </Button>
      )}
    </Card>
  )
}

/** Settings section: recurring costs per store (admin). */
export function FixedCostsSettings() {
  const { categories, error } = useCategories()
  if (!categories) return error ? <ErrorText message={error} /> : <Loading />
  return <FixedCostsCard categories={categories} />
}
