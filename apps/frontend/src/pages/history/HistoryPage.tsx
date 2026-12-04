import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Transaction } from '../../types/api'
import { Button, Card, ErrorText, Loading, MonthStepper, PageTitle } from '../../components/ui'
import { TransactionList } from '../../features/transactions/TransactionList'
import { FilterButton, FilterPanel, SearchBox } from '../../features/transactions/TransactionFilters'
import {
  dateRangeOf,
  filtersFromParams,
  filtersToParams,
  isFiltered,
  totalsOf,
  type HistoryFilters,
} from '../../features/transactions/search'
import { useStores } from '../../features/stores/storesContext'
import { formatDate, formatMoney, formatShortDate } from '../../utils/format'

function groupByDate(transactions: Transaction[]) {
  const groups = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const list = groups.get(t.date) ?? []
    list.push(t)
    groups.set(t.date, list)
  }
  return [...groups.entries()]
}

function ResultSummary({ transactions, onClear }: { transactions: Transaction[]; onClear: () => void }) {
  const totals = totalsOf(transactions)
  return (
    <Card className="flex items-center justify-between gap-3">
      <div className="min-w-0 text-sm">
        <p className="font-semibold">พบ {transactions.length.toLocaleString('th-TH')} รายการ</p>
        <p className="text-stone-600">
          รายรับ <span className="font-medium text-income tabular-nums">+{formatMoney(totals.income)}</span>
          {' · '}
          รายจ่าย <span className="font-medium text-expense tabular-nums">−{formatMoney(totals.expense)}</span>
        </p>
      </div>
      <Button variant="ghost" className="shrink-0 px-2 py-1.5 text-sm" onClick={onClear}>
        ล้างตัวกรอง
      </Button>
    </Card>
  )
}

export function HistoryPage() {
  const { selectedStoreId } = useStores()
  const [params, setParams] = useSearchParams()
  const filters = filtersFromParams(params)
  const [panelOpen, setPanelOpen] = useState(false)

  const update = useCallback(
    (patch: Partial<HistoryFilters>) =>
      setParams((current) => filtersToParams({ ...filtersFromParams(current), ...patch }), { replace: true }),
    [setParams],
  )
  const setQuery = useCallback((q: string) => update({ q }), [update])

  const range = dateRangeOf(filters)
  const query = {
    storeId: selectedStoreId,
    ...range,
    q: filters.q.trim(),
    kind: filters.kind,
    categoryId: filters.categoryId,
    paymentMethod: filters.paymentMethod,
  }
  const { data, error, loading } = useApi(`history:${JSON.stringify(query)}`, () =>
    api.get<{ transactions: Transaction[] }>('/transactions', query),
  )
  const filtered = isFiltered(filters)

  return (
    <>
      <PageTitle action={<FilterButton filters={filters} open={panelOpen} onClick={() => setPanelOpen((o) => !o)} />}>
        ประวัติรายการ
      </PageTitle>
      <SearchBox value={filters.q} onChange={setQuery} />
      {panelOpen && <FilterPanel filters={filters} onChange={update} />}
      {filters.scope === 'month' ? (
        <MonthStepper month={filters.month} onChange={(month) => update({ month })} />
      ) : (
        <p className="rounded-2xl bg-white p-3 text-center font-medium shadow-sm">
          ย้อนหลัง 1 ปี · {formatShortDate(range.from)} – {formatShortDate(range.to)}
        </p>
      )}
      <ErrorText message={error} />
      {loading && <Loading />}
      {data && filtered && (
        <ResultSummary
          transactions={data.transactions}
          onClear={() => update({ q: '', kind: null, categoryId: null, paymentMethod: null })}
        />
      )}
      {data && data.transactions.length === 0 && (
        <p className="py-8 text-center text-stone-500">
          {filtered ? 'ไม่พบรายการที่ตรงกับการค้นหา' : filters.scope === 'year' ? 'ไม่มีรายการในช่วงนี้' : 'ไม่มีรายการในเดือนนี้'}
        </p>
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
