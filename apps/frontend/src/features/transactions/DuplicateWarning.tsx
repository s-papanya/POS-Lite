import { useEffect, useRef } from 'react'
import type { Transaction } from '../../types/api'
import { Button } from '../../components/ui'
import { formatMoney, formatTime } from '../../utils/format'

/**
 * Shown when the server says the entry looks like one already saved: lists the saved entries (who
 * recorded them and when) so the user can tell a real repeat from a second recording.
 */
export function DuplicateWarning({
  duplicates,
  onConfirm,
  onCancel,
  cancelLabel = 'ไม่บันทึก',
  busy,
}: {
  duplicates: Transaction[]
  onConfirm: () => void
  onCancel: () => void
  cancelLabel?: string
  busy: boolean
}) {
  // On a phone the warning appears below the fold; bring its buttons into view.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [])

  return (
    <div ref={box} role="alert" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
      <p className="font-semibold text-amber-900">⚠️ อาจเป็นรายการซ้ำ — มีรายการแบบนี้บันทึกไว้แล้ว</p>
      <ul className="space-y-1.5">
        {duplicates.map((t) => (
          <li key={t.id} className="rounded-lg bg-white px-2.5 py-1.5">
            <div className="flex justify-between gap-2">
              <span className="truncate font-medium">{t.categoryName}</span>
              <span className={`shrink-0 font-semibold ${t.kind === 'income' ? 'text-income' : 'text-expense'}`}>
                {formatMoney(t.amount)} บาท
              </span>
            </div>
            <p className="truncate text-xs text-stone-500">
              {[t.storeName, t.note].filter(Boolean).join(' · ')}
            </p>
            <p className="text-xs text-stone-500">
              บันทึกโดย {t.createdByName ?? 'ไม่ทราบ'} · {formatTime(t.createdAt)} น.
            </p>
          </li>
        ))}
      </ul>
      <p className="text-amber-900">ถ้าเป็นคนละรายการจริง (เช่น ซื้อแก๊ส 2 ถัง) กดบันทึกซ้ำได้</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button type="button" variant="danger" onClick={onConfirm} disabled={busy}>
          บันทึกซ้ำ
        </Button>
      </div>
    </div>
  )
}
