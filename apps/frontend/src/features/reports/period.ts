import { addMonths, dayOfMonth, lastDayOf, monthOf, monthRange } from '../../utils/format'

/** The period to compare with: the whole previous month, or for the current month the same days of it. */
export function previousPeriod(month: string, today: string) {
  const prev = addMonths(month, -1)
  const range = monthRange(prev)
  if (month !== monthOf(today)) return range
  const sameDay = `${prev}-${String(dayOfMonth(today)).padStart(2, '0')}`
  return { from: range.from, to: sameDay < lastDayOf(prev) ? sameDay : lastDayOf(prev) }
}
