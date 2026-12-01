import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Transaction } from '../../types/api'
import { Card, ErrorText, Loading, MonthStepper, PageTitle } from '../../components/ui'
import { TransactionList } from '../../features/transactions/TransactionList'
import { useStores } from '../../features/stores/storesContext'
import { formatDate, monthOf, monthRange, todayISO } from '../../utils/format'

function groupByDate(transactions: Transaction[]) {
  const groups = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const list = groups.get(t.date) ?? []
    list.push(t)
    groups.set(t.date, list)
  }
  return [...groups.entries()]
}

export function HistoryPage() {
  const { selectedStoreId } = useStores()
  const [month, setMonth] = useState(() => monthOf(todayISO()))

  const { data, error, loading } = useApi(`history:${selectedStoreId ?? 'all'}:${month}`, () =>
    api.get<{ transactions: Transaction[] }>('/transactions', { storeId: selectedStoreId, ...monthRange(month) }),
  )

  return (
    <>
      <PageTitle>ประวัติรายการ</PageTitle>
      <MonthStepper month={month} onChange={setMonth} />
      <ErrorText message={error} />
      {loading && <Loading />}
      {data && data.transactions.length === 0 && (
        <p className="py-8 text-center text-stone-500">ไม่มีรายการในเดือนนี้</p>
      )}
      {data &&
        groupByDate(data.transactions).map(([date, list]) => (
          <Card key={date}>
            <h2 className="text-sm font-semibold text-stone-600">{formatDate(date)}</h2>
            <TransactionList transactions={list} showStore={selectedStoreId === undefined} />
          </Card>
        ))}
    </>
  )
}
