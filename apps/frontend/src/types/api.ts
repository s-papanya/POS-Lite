// Shapes returned by the backend API. Money values are decimal strings like "1234.50".

export type Kind = 'income' | 'expense'
export type Period = 'daily' | 'monthly' | 'percent_of_sales'
export type Role = 'admin' | 'member'

export interface User {
  id: number
  username: string
  displayName: string
  role: Role
}

export interface ManagedUser extends User {
  isActive: boolean
}

export interface Store {
  id: number
  name: string
  note: string | null
  isActive: boolean
}

export interface Category {
  id: number
  name: string
  kind: Kind
  /** Set for subcategories. */
  parentId: number | null
  isActive: boolean
}

export interface Transaction {
  id: number
  storeId: number
  storeName: string
  date: string
  kind: Kind
  categoryId: number
  categoryName: string
  amount: string
  note: string | null
  createdAt: string
}

export interface FixedCost {
  id: number
  storeId: number
  storeName: string
  categoryId: number
  categoryName: string
  name: string
  period: Period
  /** Baht per day / month; null for percent_of_sales. */
  amount: string | null
  /** Percent of the day's sales (percent_of_sales only). */
  rate: string | null
  /** Daily costs: only count on days with sales. */
  openDaysOnly: boolean
  startDate: string
  endDate: string | null
}

export interface DayTotals {
  income: string
  expense: string
  fixedCost: string
  totalCost: string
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
