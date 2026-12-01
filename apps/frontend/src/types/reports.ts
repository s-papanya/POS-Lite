import type { Kind } from './common'

export interface DayTotals {
  income: string
  expense: string
  fixedCost: string
  totalCost: string
  /** Part of fixedCost charged as % of sales. */
  salesLinkedCost: string
  profit: string
}

export interface DailyReport {
  from: string
  to: string
  storeId: number | null
  days: (DayTotals & { date: string })[]
  total: DayTotals
}

export interface CategoryReport {
  from: string
  to: string
  storeId: number | null
  categories: (CategoryTotal & { kind: Kind; children: CategoryTotal[] })[]
}

export interface CategoryTotal {
  categoryId: number
  name: string
  recorded: string
  fixedCost: string
  total: string
}

export interface MonthlyReport {
  from: string
  to: string
  storeId: number | null
  /** Today's date in Thailand; months after it have no days counted. */
  today: string
  months: (DayTotals & { month: string; days: number })[]
}

export interface StoreReport {
  from: string
  to: string
  stores: (DayTotals & { storeId: number; storeName: string; isActive: boolean })[]
}
