const moneyFormat = new Intl.NumberFormat('th-TH', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** "5200.50" → "5,200.5"; display only, never use the result for arithmetic. */
export function formatMoney(amount: string | number): string {
  return moneyFormat.format(Number(amount))
}

export function isNegative(amount: string): boolean {
  return amount.trim().startsWith('-')
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Local date as "YYYY-MM-DD". */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const todayISO = () => toISODate(new Date())

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

/** "YYYY-MM" for the month containing `iso`. */
export const monthOf = (iso: string) => iso.slice(0, 7)

export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number)
  return { from: `${month}-01`, to: toISODate(new Date(y, m, 0)) }
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const date = new Date(y, m - 1 + delta, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

const longDate = new Intl.DateTimeFormat('th-TH', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const shortDate = new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })
const monthName = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' })

export const formatDate = (iso: string) => longDate.format(parseISO(iso))
export const formatShortDate = (iso: string) => shortDate.format(parseISO(iso))
export const formatMonth = (month: string) => monthName.format(parseISO(`${month}-01`))

const compactFormat = new Intl.NumberFormat('th-TH', { notation: 'compact', maximumFractionDigits: 1 })

/** Short axis label: 1,500 → "1.5K". */
export const formatCompact = (value: number) => compactFormat.format(value)

const shortMonthName = new Intl.DateTimeFormat('th-TH', { month: 'short' })
export const formatShortMonth = (month: string) => shortMonthName.format(parseISO(`${month}-01`))

/** Day number of a "YYYY-MM-DD" date. */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10))

/**
 * Percent change from `previous` to `current`, or null when there is no meaningful base
 * (previous is zero). Uses |previous| so a smaller loss counts as an improvement.
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

/** Last day of the month of `month` ("YYYY-MM") as "YYYY-MM-DD". */
export const lastDayOf = (month: string) => monthRange(month).to

const timeFormat = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit' })
const dateTimeFormat = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/** Timestamp (ISO string from the API) → "14:05". */
export const formatTime = (timestamp: string) => timeFormat.format(new Date(timestamp))
/** Timestamp → "30 พ.ย. 69 14:05". */
export const formatDateTime = (timestamp: string) => dateTimeFormat.format(new Date(timestamp))
/** Local calendar date of a timestamp, "YYYY-MM-DD". */
export const dateOfTimestamp = (timestamp: string) => toISODate(new Date(timestamp))

export function formatPercent(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits)}%`
}
