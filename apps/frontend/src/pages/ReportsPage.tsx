import { useState } from 'react'
import { api } from '../services/api'
import { useApi } from '../hooks/useApi'
import type { CategoryReport, DailyReport, Transaction } from '../types/api'
import { Card, ErrorText, Loading, MonthStepper, PageTitle } from '../components/ui'
import { analyze } from '../features/reports/analysis'
import { BusinessInsights } from '../features/reports/BusinessInsights'
import { CategoryBreakdown } from '../features/reports/CategoryBreakdown'
import { CostPieChart } from '../features/reports/CostPieChart'
import { SummaryCards } from '../features/reports/SummaryCards'
import { useStores } from '../features/stores/storesContext'
import { addDays, addMonths, formatMoney, formatShortDate, isNegative, monthOf, monthRange, todayISO } from '../utils/format'

export function ReportsPage() {
  const { selectedStoreId } = useStores()
  const [month, setMonth] = useState(() => monthOf(todayISO()))

  const today = todayISO()
  // Only count days up to today, so fixed costs of days that have not happened yet are excluded.
  const range = monthRange(month)
  const to = range.to > today ? today : range.to
  const isFuture = range.from > today

  // The same number of days at the start of the previous month, for a fair comparison.
  const prevRange = monthRange(addMonths(month, -1))
  const elapsed = Math.round((Date.parse(to) - Date.parse(range.from)) / 86_400_000)
  const prevTo = addDays(prevRange.from, elapsed) < prevRange.to ? addDays(prevRange.from, elapsed) : prevRange.to

  const key = isFuture ? null : `reports:${selectedStoreId ?? 'all'}:${range.from}:${to}`
  const { data, error, loading } = useApi(key, async () => {
    const query = { storeId: selectedStoreId, from: range.from, to }
    const [daily, byCategory, previous, list] = await Promise.all([
      api.get<DailyReport>('/reports/daily', query),
      api.get<CategoryReport>('/reports/by-category', query),
      api.get<DailyReport>('/reports/daily', { storeId: selectedStoreId, from: prevRange.from, to: prevTo }),
      api.get<{ transactions: Transaction[] }>('/transactions', query),
    ])
    return { daily, byCategory, previous, transactions: list.transactions }
  })

  const days = data ? [...data.daily.days].reverse() : []
  const expenses = data?.byCategory.categories.filter((c) => c.kind === 'expense') ?? []
  const analysis = data
    ? analyze({ daily: data.daily, previous: data.previous, expenses, transactions: data.transactions })
    : null

  return (
    <>
      <PageTitle>รายงาน</PageTitle>
      <MonthStepper month={month} onChange={setMonth} />
      <ErrorText message={error} />
      {loading && <Loading />}
      {isFuture && <p className="py-8 text-center text-stone-500">ยังไม่ถึงเดือนนี้</p>}
      {data && analysis && (
        <>
          <SummaryCards totals={data.daily.total} profitLabel="กำไรทั้งเดือน" />

          <Card>
            <h2 className="mb-3 font-semibold">สัดส่วนต้นทุน</h2>
            <CostPieChart rows={expenses} />
          </Card>

          <BusinessInsights analysis={analysis} />

          <Card>
            <h2 className="mb-3 font-semibold">ต้นทุนแยกตามหมวด</h2>
            <CategoryBreakdown rows={expenses} total={Number(data.daily.total.totalCost)} />
          </Card>

          <Card className="px-0 pb-2">
            <h2 className="mb-2 px-4 font-semibold">กำไรขาดทุนรายวัน</h2>
            {days.length === 0 ? (
              <p className="px-4 py-2 text-sm text-stone-500">ยังไม่มีข้อมูล</p>
            ) : (
              <table className="w-full text-sm tabular-nums">
                <thead className="text-stone-500">
                  <tr className="border-b border-stone-100">
                    <th className="py-2 pl-4 text-left font-medium">วันที่</th>
                    <th className="py-2 text-right font-medium">รายรับ</th>
                    <th className="py-2 text-right font-medium">ต้นทุน</th>
                    <th className="py-2 pr-4 text-right font-medium">กำไร</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.date} className="border-b border-stone-50 last:border-0">
                      <td className="py-2 pl-4 text-stone-700">{formatShortDate(d.date)}</td>
                      <td className="py-2 text-right">{formatMoney(d.income)}</td>
                      <td className="py-2 text-right">{formatMoney(d.totalCost)}</td>
                      <td
                        className={`py-2 pr-4 text-right font-semibold ${isNegative(d.profit) ? 'text-expense' : 'text-income'}`}
                      >
                        {formatMoney(d.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </>
  )
}
