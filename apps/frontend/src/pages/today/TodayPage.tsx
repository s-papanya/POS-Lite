import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { CategoryReport, DailyReport, Transaction } from '../../types/api'
import { Card, ErrorText, Loading, Stepper } from '../../components/ui'
import { SummaryCards } from '../../features/reports/SummaryCards'
import { DaySummaryCard } from '../../features/reports/DaySummaryCard'
import { summarizeDay } from '../../features/reports/daySummary'
import { TransactionList } from '../../features/transactions/TransactionList'
import { useStores } from '../../features/stores/storesContext'
import { StoreDayStatus } from '../../features/stores/StoreDayStatus'
import { useAuth } from '../../features/auth/authContext'
import { addDays, formatDate, formatMoney, todayISO } from '../../utils/format'

export function TodayPage() {
  const { selectedStoreId, activeStores } = useStores()
  const isAdmin = useAuth().user?.role === 'admin'
  const [date, setDate] = useState(todayISO)
  const isToday = date === todayISO()

  const { data, error, loading } = useApi(`today:${selectedStoreId ?? 'all'}:${date}`, async () => {
    const query = { storeId: selectedStoreId, from: date, to: date }
    // The 7 days before are only for the comparisons in the daily summary.
    const [report, list, week, byCategory] = await Promise.all([
      api.get<DailyReport>('/reports/daily', query),
      api.get<{ transactions: Transaction[] }>('/transactions', query),
      api.get<DailyReport>('/reports/daily', { ...query, from: addDays(date, -7) }),
      api.get<CategoryReport>('/reports/by-category', query),
    ])
    return { report, transactions: list.transactions, week, byCategory }
  })

  const { data: pending } = useApi(isAdmin ? 'quick-pending-count' : null, () =>
    api.get<{ count: number }>('/quick-entries/pending/count'),
  )

  if (activeStores.length === 0) {
    return (
      <Card className="space-y-2 text-center">
        <p className="font-medium">ยังไม่มีร้าน</p>
        {isAdmin ? (
          <>
            <p className="text-sm text-stone-500">เริ่มต้นด้วยการเพิ่มร้านในหน้าตั้งค่า</p>
            <Link to="/settings" className="inline-block rounded-xl bg-brand px-4 py-2 font-medium text-white">
              ไปที่ตั้งค่า
            </Link>
          </>
        ) : (
          <p className="text-sm text-stone-500">ให้ผู้ดูแลเพิ่มร้านก่อน แล้วจึงเริ่มบันทึกได้</p>
        )}
      </Card>
    )
  }

  return (
    <>
      <Stepper
        label={isToday ? `วันนี้ · ${formatDate(date)}` : formatDate(date)}
        onPrev={() => setDate(addDays(date, -1))}
        onNext={() => setDate(addDays(date, 1))}
        nextDisabled={isToday}
      >
        <label className="relative cursor-pointer">
          <span>{isToday ? `วันนี้ · ${formatDate(date)}` : formatDate(date)}</span>
          <input
            type="date"
            aria-label="เลือกวันที่"
            value={date}
            max={todayISO()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="absolute inset-0 opacity-0"
          />
        </label>
      </Stepper>

      {pending && pending.count > 0 && (
        <Link
          to="/pending"
          className="flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-amber-900 shadow-sm"
        >
          <span>⏳ มี {pending.count} รายการรอตรวจ</span>
          <span className="font-medium">ตรวจ →</span>
        </Link>
      )}
      <StoreDayStatus date={date} />
      <ErrorText message={error} />
      {loading && !data && <Loading />}
      {data && (
        <>
          <SummaryCards totals={data.report.total} />
          <DaySummaryCard
            summary={summarizeDay({
              days: data.week.days,
              categories: data.byCategory.categories,
              label: isToday ? 'วันนี้' : 'วันนั้น',
            })}
          />
          <Card>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-semibold">รายการ</h2>
              <Link to="/record" className="text-sm font-medium text-brand">
                + บันทึก
              </Link>
            </div>
            {data.transactions.length === 0 ? (
              <p className="py-4 text-center text-sm text-stone-500">ยังไม่มีรายการในวันนี้</p>
            ) : (
              <TransactionList transactions={data.transactions} showStore={selectedStoreId === undefined} />
            )}
            {data.report.total.fixedCost !== '0.00' && (
              <p className="mt-2 border-t border-stone-100 pt-2 text-sm text-stone-500">
                ต้นทุนรวมค่าใช้จ่ายประจำของวันนี้แล้ว {formatMoney(data.report.total.fixedCost)} บาท
                (เช่น ค่าแรง ค่าเช่าตาม % ยอดขาย)
              </p>
            )}
          </Card>
        </>
      )}
    </>
  )
}
