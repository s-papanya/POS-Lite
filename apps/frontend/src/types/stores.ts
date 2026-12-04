export interface Store {
  id: number
  name: string
  note: string | null
  isActive: boolean
  /** Weekdays the store normally opens: 0 = Sunday … 6 = Saturday. */
  openWeekdays: number[]
}
