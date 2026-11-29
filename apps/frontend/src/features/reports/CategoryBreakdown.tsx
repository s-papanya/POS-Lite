import type { CategoryReport } from '../../types/api'
import { formatMoney } from '../../utils/format'

type Row = CategoryReport['categories'][number]

/** Horizontal bars (one hue, magnitude only) with the value written next to each label. */
export function CategoryBreakdown({ rows, total }: { rows: Row[]; total: number }) {
  if (rows.length === 0) return <p className="py-2 text-sm text-stone-500">ไม่มีข้อมูล</p>
  const max = Math.max(...rows.map((r) => Number(r.total)))
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const value = Number(r.total)
        const share = total > 0 ? Math.round((value / total) * 100) : 0
        return (
          <li key={r.categoryId}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 tabular-nums text-stone-700">
                {formatMoney(r.total)} <span className="text-stone-500">({share}%)</span>
              </span>
            </div>
            <div className="mt-1 h-2 rounded bg-stone-100" aria-hidden>
              <div
                className="h-2 rounded bg-brand"
                style={{ width: `${max > 0 ? Math.max((value / max) * 100, 1) : 0}%` }}
              />
            </div>
            {r.fixedCost !== '0.00' && (
              <p className="mt-0.5 text-xs text-stone-500">
                จ่ายจริง {formatMoney(r.recorded)} · ค่าใช้จ่ายประจำ {formatMoney(r.fixedCost)}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
