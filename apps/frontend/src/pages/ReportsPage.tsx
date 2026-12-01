import { useState } from 'react'
import { api } from '../services/api'
import { useApi } from '../hooks/useApi'
import type { CategoryReport, DailyReport, StoreReport, Transaction } from '../types/api'
import { Card, ErrorText, Loading, MonthStepper, PageTitle } from '../components/ui'
import { analyze } from '../features/reports/analysis'
import { BarChart, type BarDatum } from '../features/reports/BarChart'
import { BusinessInsights } from '../features/reports/BusinessInsights'
import { CategoryBreakdown } from '../features/reports/CategoryBreakdown'
import { MonthSummary } from '../features/reports/MonthSummary'
import { StoreComparison } from '../features/reports/StoreComparison'
import { SummaryCards } from '../features/reports/SummaryCards'
import { TrendSection } from '../features/reports/TrendSection'
import { useStores } from '../features/stores/storesContext'
import {
  addMonths,
  dayOfMonth,
  formatDate,
  formatMoney,
  formatShortDate,
  isNegative,
  lastDayOf,
  monthOf,
  monthRange,
  todayISO,
} from '../utils/format'

/** The period to compare with: the whole previous month, or for the current month the same days of it. */
function previousPeriod(month: string, today: string) {
  const prev = addMonths(month, -1)
  const range = monthRange(prev)
  if (month !== monthOf(today)) return range
  const sameDay = `${prev}-${String(dayOfMonth(today)).padStart(2, '0')}`
  return { from: range.from, to: sameDay < lastDayOf(prev) ? sameDay : lastDayOf(prev) }
}

export function ReportsPage() {
  const { selectedStoreId, stores } = useStores()
  const [month, setMonth] = useState(() => monthOf(todayISO()))

  const today = todayISO()
  const isCurrentMonth = month === monthOf(today)
  // Only count days up to today, so fixed costs of days that have not happened yet are excluded.
  const range = monthRange(month)
  const to = range.to > today ? today : range.to
  const isFuture = range.from > today
  const compareStores = selectedStoreId === undefined && stores.length >= 2

  const key = isFuture ? null : `reports:${selectedStoreId ?? 'all'}:${range.from}:${to}:${compareStores}`
  const { data, error, loading } = useApi(key, async () => {
    const query = { storeId: selectedStoreId, from: range.from, to }
    const prev = previousPeriod(month, today)
    const [daily, byCategory, previous, byStore, list] = await Promise.all([
      api.get<DailyReport>('/reports/daily', query),
      api.get<CategoryReport>('/reports/by-category', query),
      api.get<DailyReport>('/reports/daily', { storeId: selectedStoreId, ...prev }),
      compareStores ? api.get<StoreReport>('/reports/by-store', { from: range.from, to }) : Promise.resolve(null),
      api.get<{ transactions: Transaction[] }>('/transactions', query),
    ])
    return { daily, byCategory, previous, byStore, transactions: list.transactions }
  })

  const expenses = data?.byCategory.categories.filter((c) => c.kind === 'expense') ?? []
  const analysis = data
    ? analyze({ daily: data.daily, expenses, transactions: data.transactions })
    : null
  const bars: BarDatum[] =
    data?.daily.days.map((d) => ({
      key: d.date,
      label: String(dayOfMonth(d.date)),
      title: formatDate(d.date),
      value: Number(d.profit),
      details: [
        { label: 'รายรับ', value: formatMoney(d.income) },
        { label: 'ต้นทุน', value: formatMoney(d.totalCost) },
      ],
      note: Number(d.income) === 0 && Number(d.expense) === 0 && Number(d.fixedCost) === 0 ? 'ไม่มีรายการ (วันหยุด)' : undefined,
    })) ?? []

  return (
    <>
      <PageTitle>รายงาน</PageTitle>
      <MonthStepper month={month} onChange={setMonth} />
      <ErrorText message={error} />
      {loading && <Loading />}
      {isFuture && <p className="py-8 text-center text-stone-500">ยังไม่ถึงเดือนนี้</p>}
      {data && (
        <>
          <Card>
            <MonthSummary
              report={data.daily}
              previous={data.previous.total}
              categories={data.byCategory.categories}
              isCurrentMonth={isCurrentMonth}
            />
          </Card>

          <SummaryCards
            totals={data.daily.total}
            profitLabel={isCurrentMonth ? 'กำไรเดือนนี้ (ถึงวันนี้)' : 'กำไรทั้งเดือน'}
            previous={data.previous.total}
            compareLabel={isCurrentMonth ? 'เทียบกับเดือนก่อนในช่วงวันเดียวกัน' : 'เทียบกับเดือนก่อน'}
          />

          <Card className="space-y-2">
            <div>
              <h2 className="font-semibold">กำไรขาดทุนรายวัน</h2>
              <p className="text-xs text-stone-500">แตะที่แท่งเพื่อดูตัวเลข · แท่งเขียวขึ้น = กำไร · แท่งแดงลง = ขาดทุน</p>
            </div>
            <BarChart
              data={bars}
              ariaLabel={`กำไรขาดทุนรายวัน ${bars.length} วัน กำไรรวม ${formatMoney(data.daily.total.profit)} บาท ดูตัวเลขทุกวันได้ในตารางด้านล่าง`}
            />
            <details className="group">
              <summary className="cursor-pointer select-none py-1 text-sm font-medium text-brand">ดูเป็นตาราง</summary>
              <table className="mt-2 w-full text-sm tabular-nums">
                <thead className="text-stone-500">
                  <tr className="border-b border-stone-100">
                    <th className="py-2 text-left font-medium">วันที่</th>
                    <th className="py-2 text-right font-medium">รายรับ</th>
                    <th className="py-2 text-right font-medium">ต้นทุน</th>
                    <th className="py-2 text-right font-medium">กำไร</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.daily.days].reverse().map((d) => (
                    <tr key={d.date} className="border-b border-stone-50 last:border-0">
                      <td className="py-2 text-stone-700">{formatShortDate(d.date)}</td>
                      <td className="py-2 text-right">{formatMoney(d.income)}</td>
                      <td className="py-2 text-right">{formatMoney(d.totalCost)}</td>
                      <td className={`py-2 text-right font-semibold ${isNegative(d.profit) ? 'text-expense' : 'text-income'}`}>
                        {formatMoney(d.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">ต้นทุนแยกตามหมวด</h2>
            <CategoryBreakdown rows={expenses} total={Number(data.daily.total.totalCost)} />
          </Card>

          {analysis && <BusinessInsights analysis={analysis} />}

          {data.byStore && data.byStore.stores.length >= 2 && (
            <Card>
              <h2 className="mb-3 font-semibold">เทียบแต่ละร้าน</h2>
              <StoreComparison stores={data.byStore.stores} />
            </Card>
          )}
        </>
      )}
      {!isFuture && (
        <Card>
          <TrendSection month={month} storeId={selectedStoreId} />
        </Card>
      )}
    </>
  )
}
