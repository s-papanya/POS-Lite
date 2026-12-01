import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { MonthlyReport } from '../../types/api'
import { ErrorText, Loading, Segmented } from '../../components/ui'
import { addMonths, formatMoney, formatMonth, formatShortMonth } from '../../utils/format'
import { BarChart, type BarDatum } from './BarChart'

/** Monthly profit for the last 6 or 12 months, ending with `month`. */
export function TrendSection({ month, storeId }: { month: string; storeId?: number }) {
  const [span, setSpan] = useState<'6' | '12'>('6')
  const from = addMonths(month, -(Number(span) - 1))

  const { data, error, loading } = useApi(`trend:${storeId ?? 'all'}:${from}:${month}`, () =>
    api.get<MonthlyReport>('/reports/monthly', { storeId, from, to: month }),
  )

  const thisMonth = data?.today.slice(0, 7)
  // Leave out future months, and the months before the first recorded activity.
  const counted = data?.months.filter((m) => m.days > 0) ?? []
  const firstActive = counted.findIndex((m) => Number(m.income) > 0 || Number(m.totalCost) > 0)
  const months = firstActive === -1 ? [] : counted.slice(firstActive)
  const bars: BarDatum[] = months.map((m) => ({
    key: m.month,
    label: formatShortMonth(m.month),
    title: formatMonth(m.month),
    value: Number(m.profit),
    muted: m.month === thisMonth,
    note: m.month === thisMonth ? 'เดือนนี้ยังไม่จบ (ถึงวันนี้)' : undefined,
    details: [
      { label: 'รายรับ', value: formatMoney(m.income) },
      { label: 'ต้นทุน', value: formatMoney(m.totalCost) },
    ],
  }))

  const complete = months.filter((m) => m.month !== thisMonth && (Number(m.income) > 0 || Number(m.totalCost) > 0))
  const average = complete.length ? complete.reduce((sum, m) => sum + Number(m.profit), 0) / complete.length : null
  const best = complete.length ? complete.reduce((a, b) => (Number(b.profit) > Number(a.profit) ? b : a)) : null

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">แนวโน้มกำไรรายเดือน</h2>
        <div className="w-36">
          <Segmented
            value={span}
            onChange={setSpan}
            options={[
              { value: '6', label: '6 เดือน' },
              { value: '12', label: '12 เดือน' },
            ]}
          />
        </div>
      </div>
      <ErrorText message={error} />
      {loading && <Loading />}
      {data && bars.length === 0 && <p className="text-sm text-stone-500">ยังไม่มีข้อมูล</p>}
      {data && bars.length > 0 && (
        <>
          <BarChart
            data={bars}
            ariaLabel={`กำไรรายเดือน ${bars.length} เดือนล่าสุด ${bars.map((b) => `${b.title} ${formatMoney(b.value)}`).join(', ')}`}
          />
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-stone-500">กำไรเฉลี่ยต่อเดือน</dt>
              <dd className="font-semibold">{average === null ? '—' : `${formatMoney(Math.round(average))} บาท`}</dd>
            </div>
            <div>
              <dt className="text-stone-500">เดือนที่ดีที่สุด</dt>
              <dd className="font-semibold">{best ? `${formatMonth(best.month)}` : '—'}</dd>
            </div>
          </dl>
          {thisMonth && months.some((m) => m.month === thisMonth) && (
            <p className="text-xs text-stone-500">แท่งสีจางคือเดือนนี้ ซึ่งยังไม่จบเดือน · ค่าเฉลี่ยไม่รวมเดือนนี้</p>
          )}
        </>
      )}
    </div>
  )
}
