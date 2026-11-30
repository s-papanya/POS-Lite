import type { DayTotals } from '../../types/api'
import { formatMoney, isNegative } from '../../utils/format'

/** Profit headline plus income / cost breakdown for a day or a period. */
export function SummaryCards({ totals, profitLabel = 'กำไร' }: { totals: DayTotals; profitLabel?: string }) {
  const loss = isNegative(totals.profit)
  return (
    <div className="space-y-3">
      <section
        className={`rounded-2xl p-4 text-white shadow-sm ${loss ? 'bg-expense' : 'bg-income'}`}
        aria-label={profitLabel}
      >
        <p className="text-sm opacity-90">{loss ? 'ขาดทุน' : profitLabel}</p>
        <p className="text-4xl font-bold tabular-nums">
          {formatMoney(loss ? totals.profit.slice(1) : totals.profit)}
          <span className="ml-1 text-lg font-medium">บาท</span>
        </p>
      </section>
      <div className="grid grid-cols-2 gap-3">
        <section className="rounded-2xl bg-white p-3 shadow-sm">
          <p className="text-sm text-stone-500">รายรับ</p>
          <p className="text-xl font-semibold tabular-nums text-income">{formatMoney(totals.income)}</p>
        </section>
        <section className="rounded-2xl bg-white p-3 shadow-sm">
          <p className="text-sm text-stone-500">ต้นทุนรวม</p>
          <p className="text-xl font-semibold tabular-nums text-expense">{formatMoney(totals.totalCost)}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            จ่ายจริง {formatMoney(totals.expense)} · ประจำ {formatMoney(totals.fixedCost)}
          </p>
        </section>
      </div>
    </div>
  )
}
