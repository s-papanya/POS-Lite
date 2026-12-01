import type { Period } from './common'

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
