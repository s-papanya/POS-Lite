// Shapes returned by the backend API. Money values are decimal strings like "1234.50".

export type Kind = 'income' | 'expense'
export type Period = 'daily' | 'monthly'

export interface User {
  id: number
  username: string
  displayName: string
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
  amount: string
  period: Period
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
  categories: {
    categoryId: number
    name: string
    kind: Kind
    recorded: string
    fixedCost: string
    total: string
  }[]
}
