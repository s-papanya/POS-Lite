// Plain-language summary of one day, compared with the day before and the previous week.
import type { CategoryReport, DailyReport } from '../../types/api'
import { formatMoney } from '../../utils/format'

export interface DaySummary {
  /** False when nothing was recorded that day (no sales and no purchases). */
  hasEntries: boolean
  headline: string
  lines: string[]
}

const n = (s: string) => Number(s)
const baht = (v: number) => `${formatMoney(Math.round(Math.abs(v)))} บาท`

/**
 * `days` covers the day itself and the days before it (oldest first; the last one is the day).
 * `label` names the day in the text, e.g. "วันนี้".
 */
export function summarizeDay(input: {
  days: DailyReport['days']
  categories: CategoryReport['categories']
  label: string
}): DaySummary {
  const { days, categories, label } = input
  const day = days[days.length - 1]
  if (!day || (n(day.income) === 0 && n(day.expense) === 0)) {
    return { hasEntries: false, headline: `${label}ยังไม่มีการบันทึก`, lines: [] }
  }

  const profit = n(day.profit)
  const headline = `${label}${profit >= 0 ? 'กำไร' : 'ขาดทุน'} ${baht(profit)}`
  const lines: string[] = []

  const yesterday = days[days.length - 2]
  if (yesterday && (n(yesterday.income) > 0 || n(yesterday.expense) > 0)) {
    const diff = profit - n(yesterday.profit)
    if (Math.abs(diff) < 1) lines.push('กำไรใกล้เคียงกับเมื่อวาน')
    else lines.push(`กำไร${diff > 0 ? 'มากกว่า' : 'น้อยกว่า'}เมื่อวาน ${baht(diff)}`)
  }

  const income = n(day.income)
  const before = days.slice(0, -1).filter((d) => n(d.income) > 0)
  if (income > 0 && before.length >= 3) {
    const avg = before.reduce((s, d) => s + n(d.income), 0) / before.length
    const pct = ((income - avg) / avg) * 100
    if (Math.abs(pct) < 5) lines.push(`ยอดขายใกล้เคียงค่าเฉลี่ยช่วง ${before.length} วันก่อน (${baht(avg)})`)
    else lines.push(`ยอดขาย${pct > 0 ? 'สูงกว่า' : 'ต่ำกว่า'}ค่าเฉลี่ยช่วง ${before.length} วันก่อน ${Math.abs(pct).toFixed(0)}% (เฉลี่ย ${baht(avg)})`)
  }

  const totalCost = n(day.totalCost)
  const topCost = categories.filter((c) => c.kind === 'expense' && n(c.total) > 0)[0]
  if (topCost && totalCost > 0) {
    lines.push(`ต้นทุนก้อนใหญ่สุด: ${topCost.name} ${baht(n(topCost.total))} (${Math.round((n(topCost.total) / totalCost) * 100)}% ของต้นทุน)`)
  }

  return { hasEntries: true, headline, lines }
}
