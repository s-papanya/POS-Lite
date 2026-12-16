/** How a fixed-cost rule behaves in a month (see docs/features/break-even.md). */
export type BreakEvenCostKind = 'monthly' | 'daily' | 'perOpenDay' | 'percentOfSales'

/** GET /break-even: the inputs of the break-even page for one store. */
export interface BreakEvenData {
  store: { id: number; name: string; isActive: boolean; openWeekdays: number[] }
  /** Today in Thailand. */
  today: string
  /** Recorded entries from `from` to `to` (ends yesterday). */
  window: {
    from: string
    to: string
    days: number
    /** Days with at least one income entry. */
    salesDays: number
    income: string
    expense: string
    averageDailySales: string | null
    /** Recorded expenses ÷ income, e.g. 0.42; null without sales. */
    recordedCostRate: number | null
  }
  /** This month's planned opening days (opening weekdays minus วันหยุดพิเศษ). */
  month: { month: string; daysInMonth: number; openDays: number; closedDays: number }
  /** Fixed-cost rules in force today. */
  fixedCosts: {
    id: number
    name: string
    categoryName: string
    kind: BreakEvenCostKind
    amount: string | null
    rate: string | null
  }[]
}
