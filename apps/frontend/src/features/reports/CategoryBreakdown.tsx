import type { CategoryReport, CategoryTotal } from '../../types/api'
import { formatMoney } from '../../utils/format'

type Row = CategoryReport['categories'][number]

const pct = (value: number, total: number) => (total > 0 ? Math.round((value / total) * 100) : 0)

function SourceNote({ row }: { row: CategoryTotal }) {
  if (row.fixedCost === '0.00') return null
  return (
    <p className="mt-0.5 text-xs text-stone-500">
      จ่ายจริง {formatMoney(row.recorded)} · ค่าใช้จ่ายประจำ {formatMoney(row.fixedCost)}
    </p>
  )
}

/**
 * Horizontal bars (one hue, magnitude only) with the value written next to each label.
 * Subcategories are listed under their parent with a lighter bar scaled to the parent.
 */
export function CategoryBreakdown({ rows, total }: { rows: Row[]; total: number }) {
  if (rows.length === 0) return <p className="py-2 text-sm text-stone-500">ไม่มีข้อมูล</p>
  const max = Math.max(...rows.map((r) => Number(r.total)))
  return (
    <ul className="space-y-4">
      {rows.map((r) => {
        const value = Number(r.total)
        return (
          <li key={r.categoryId}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 tabular-nums text-stone-700">
                {formatMoney(r.total)} <span className="text-stone-500">({pct(value, total)}%)</span>
              </span>
            </div>
            <div className="mt-1 h-2 rounded bg-stone-100" aria-hidden>
              <div className="h-2 rounded bg-brand" style={{ width: `${max > 0 ? Math.max((value / max) * 100, 1) : 0}%` }} />
            </div>
            <SourceNote row={r} />
            {r.children.length > 0 && (
              <ul className="mt-2 space-y-1.5 border-l-2 border-stone-100 pl-3">
                {r.children.map((c) => {
                  const childValue = Number(c.total)
                  return (
                    <li key={c.categoryId}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate text-stone-700">{c.name}</span>
                        <span className="shrink-0 tabular-nums text-stone-600">
                          {formatMoney(c.total)} <span className="text-stone-400">({pct(childValue, value)}%)</span>
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 rounded bg-stone-100" aria-hidden>
                        <div
                          className="h-1.5 rounded bg-brand/60"
                          style={{ width: `${value > 0 ? Math.max((childValue / value) * 100, 1) : 0}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
