import type { StoreReport } from '../../types/api'
import { formatMoney } from '../../utils/format'

/**
 * Side-by-side profit of each store. One bar per store, labelled with its name and value, so no
 * per-store colors are needed; bar color only shows profit (green) or loss (red).
 */
export function StoreComparison({ stores }: { stores: StoreReport['stores'] }) {
  const rows = [...stores].sort((a, b) => Number(b.profit) - Number(a.profit))
  const max = Math.max(1, ...rows.map((s) => Math.abs(Number(s.profit))))
  const [first, second] = rows
  const gap = first && second ? Number(first.profit) - Number(second.profit) : 0

  return (
    <div className="space-y-4">
      {first && second && gap > 0 && (
        <p className="text-sm text-stone-700">
          <span className="font-semibold">{first.storeName}</span> กำไรมากกว่า {second.storeName} {formatMoney(gap)} บาท
        </p>
      )}
      <ul className="space-y-4">
        {rows.map((s) => {
          const profit = Number(s.profit)
          const income = Number(s.income)
          const margin = income > 0 ? Math.round((profit / income) * 100) : null
          return (
            <li key={s.storeId}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">
                  {s.storeName}
                  {!s.isActive && <span className="text-xs text-stone-400"> (ปิดแล้ว)</span>}
                </span>
                <span className="shrink-0 text-sm font-semibold">
                  {profit < 0 ? 'ขาดทุน ' : 'กำไร '}
                  {formatMoney(Math.abs(profit))}
                </span>
              </div>
              <div className="mt-1 h-3 rounded bg-stone-100" aria-hidden>
                <div
                  className="h-3 rounded"
                  style={{
                    width: `${Math.max((Math.abs(profit) / max) * 100, profit === 0 ? 0 : 1)}%`,
                    background: profit >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                />
              </div>
              <p className="mt-1 text-xs text-stone-500">
                รายรับ {formatMoney(s.income)} · ต้นทุน {formatMoney(s.totalCost)}
                {margin !== null && ` · กำไร ${margin}% ของยอดขาย`}
              </p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
