import type { Kind, PaymentMethod, Transaction } from '../../types/api'
import { addDays, monthOf, monthRange, todayISO } from '../../utils/format'

/** History search and filters. Kept in the URL so "back" from an entry returns to the same results. */
export interface HistoryFilters {
  q: string
  kind: Kind | null
  categoryId: number | null
  paymentMethod: PaymentMethod | null
  /** One month (with the month stepper), or the last 365 days. */
  scope: 'month' | 'year'
  month: string
}

const KINDS: Kind[] = ['income', 'expense']
const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'transfer', 'card', 'credit', 'other']

export function filtersFromParams(params: URLSearchParams, today = todayISO()): HistoryFilters {
  const kind = params.get('kind') as Kind | null
  const pay = params.get('pay') as PaymentMethod | null
  const cat = Number(params.get('cat'))
  const month = params.get('month') ?? ''
  return {
    q: params.get('q') ?? '',
    kind: kind && KINDS.includes(kind) ? kind : null,
    categoryId: Number.isInteger(cat) && cat > 0 ? cat : null,
    paymentMethod: pay && PAYMENT_METHODS.includes(pay) ? pay : null,
    scope: params.get('scope') === 'year' ? 'year' : 'month',
    month: /^\d{4}-\d{2}$/.test(month) ? month : monthOf(today),
  }
}

/** Only non-default values, so a plain History link stays /history. */
export function filtersToParams(f: HistoryFilters, today = todayISO()): Record<string, string> {
  const out: Record<string, string> = {}
  if (f.q.trim()) out.q = f.q
  if (f.kind) out.kind = f.kind
  if (f.categoryId) out.cat = String(f.categoryId)
  if (f.paymentMethod) out.pay = f.paymentMethod
  if (f.scope === 'year') out.scope = 'year'
  else if (f.month !== monthOf(today)) out.month = f.month
  return out
}

export function dateRangeOf(f: HistoryFilters, today = todayISO()): { from: string; to: string } {
  return f.scope === 'year' ? { from: addDays(today, -364), to: today } : monthRange(f.month)
}

/** How many filters besides the text search are set (shown on the filter button). */
export const activeFilterCount = (f: HistoryFilters) =>
  [f.kind, f.categoryId, f.paymentMethod].filter((v) => v !== null).length

export const isFiltered = (f: HistoryFilters) => f.q.trim() !== '' || activeFilterCount(f) > 0

/** Sum as integer satang so totals are exact; returned as decimal strings like the API's. */
export function totalsOf(transactions: Transaction[]): { income: string; expense: string } {
  let income = 0
  let expense = 0
  for (const t of transactions) {
    const [baht, satang = ''] = t.amount.split('.')
    const value = Number(baht) * 100 + Number(satang.padEnd(2, '0').slice(0, 2))
    if (t.kind === 'income') income += value
    else expense += value
  }
  const fmt = (v: number) => `${Math.floor(v / 100)}.${String(v % 100).padStart(2, '0')}`
  return { income: fmt(income), expense: fmt(expense) }
}
