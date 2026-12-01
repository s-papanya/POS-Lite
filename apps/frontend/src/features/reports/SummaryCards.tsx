import type { DayTotals } from '../../types/api'
import { formatMoney, isNegative } from '../../utils/format'
import { ChangeBadge } from './ChangeBadge'

/**
 * Profit headline plus income / cost breakdown for a day or a period. With `previous`, each figure
 * shows its change against that period (`compareLabel` names it, e.g. "เทียบเดือนก่อน").
 */
export function SummaryCards({
  totals,
  profitLabel = 'กำไร',
  previous,
  compareLabel,
}: {
  totals: DayTotals
  profitLabel?: string
  previous?: DayTotals
  compareLabel?: string
}) {
  const loss = isNegative(totals.profit)
  return (
    <div className="space-y-3">
      <section className={`rounded-2xl p-4 text-white shadow-sm ${loss ? 'bg-expense' : 'bg-income'}`} aria-label={profitLabel}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm opacity-90">{loss ? 'ขาดทุน' : profitLabel}</p>
          {previous && <ChangeBadge current={Number(totals.profit)} previous={Number(previous.profit)} onDark />}
        </div>
        <p className="text-4xl font-bold">
          {formatMoney(loss ? totals.profit.slice(1) : totals.profit)}
          <span className="ml-1 text-lg font-medium">บาท</span>
        </p>
        {previous && compareLabel && <p className="mt-0.5 text-xs opacity-80">{compareLabel}</p>}
      </section>
      <div className="grid grid-cols-2 gap-3">
        <section className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-sm text-stone-500">รายรับ</p>
            {previous && <ChangeBadge current={Number(totals.income)} previous={Number(previous.income)} />}
          </div>
          <p className="text-xl font-semibold text-income">{formatMoney(totals.income)}</p>
        </section>
        <section className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-sm text-stone-500">ต้นทุนรวม</p>
            {previous && <ChangeBadge current={Number(totals.totalCost)} previous={Number(previous.totalCost)} upIsGood={false} />}
          </div>
          <p className="text-xl font-semibold text-expense">{formatMoney(totals.totalCost)}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            จ่ายจริง {formatMoney(totals.expense)} · ประจำ {formatMoney(totals.fixedCost)}
          </p>
        </section>
      </div>
    </div>
  )
}
