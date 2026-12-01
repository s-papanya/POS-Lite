import type { CategoryReport, DailyReport, DayTotals } from '../../types/api'
import { formatDate, formatMoney, percentChange } from '../../utils/format'

/** Plain-language summary of a month for quick reading, plus a few highlights. */
export function MonthSummary({
  report,
  previous,
  categories,
  isCurrentMonth,
}: {
  report: DailyReport
  previous?: DayTotals
  categories: CategoryReport['categories']
  isCurrentMonth: boolean
}) {
  const profit = Number(report.total.profit)
  const activeDays = report.days.filter((d) => Number(d.income) > 0 || Number(d.expense) > 0)

  if (activeDays.length === 0) {
    return <p className="text-stone-600">ยังไม่มีการบันทึกในเดือนนี้</p>
  }

  const period = isCurrentMonth ? 'เดือนนี้ (ถึงวันนี้)' : 'เดือนนี้'
  const headline = `${period}${profit >= 0 ? 'กำไร' : 'ขาดทุน'} ${formatMoney(Math.abs(profit))} บาท`

  let comparison: string | null = null
  if (previous) {
    const pct = percentChange(profit, Number(previous.profit))
    const against = isCurrentMonth ? 'เดือนก่อนในช่วงเดียวกัน' : 'เดือนก่อน'
    const previousEmpty = Number(previous.income) === 0 && Number(previous.totalCost) === 0
    if (previousEmpty) comparison = `ยังไม่มีข้อมูลของ${against}ให้เทียบ`
    else if (pct === null) comparison = null
    else if (Math.abs(pct) < 0.5) comparison = `ใกล้เคียงกับ${against}`
    else comparison = `${pct > 0 ? 'ดีกว่า' : 'น้อยกว่า'}${against} ${Math.abs(pct).toFixed(0)}%`
  }

  const best = activeDays.reduce((a, b) => (Number(b.profit) > Number(a.profit) ? b : a))
  const lossDays = activeDays.filter((d) => Number(d.profit) < 0).length
  const totalCost = Number(report.total.totalCost)
  const topCost = categories.filter((c) => c.kind === 'expense')[0]

  const highlights: string[] = []
  // A "best day" only means something once there are a few days to compare.
  if (activeDays.length >= 3 && Number(best.profit) > 0) highlights.push(`วันที่กำไรดีที่สุด: ${formatDate(best.date)} (${formatMoney(best.profit)} บาท)`)
  highlights.push(lossDays === 0 ? 'ไม่มีวันไหนขาดทุนเลย' : `มีวันที่ขาดทุน ${lossDays} วัน (จาก ${activeDays.length} วันที่เปิดร้าน)`)
  if (topCost && totalCost > 0) {
    highlights.push(`ต้นทุนก้อนใหญ่สุดคือ "${topCost.name}" ${Math.round((Number(topCost.total) / totalCost) * 100)}% ของต้นทุนทั้งหมด`)
  }

  return (
    <div className="space-y-2">
      <p className="text-lg font-semibold leading-snug">
        {headline}
        {comparison && <span className="block text-base font-medium text-stone-600">{comparison}</span>}
      </p>
      <ul className="space-y-1 text-sm text-stone-600">
        {highlights.map((h) => (
          <li key={h} className="flex gap-2">
            <span aria-hidden className="text-stone-400">•</span>
            {h}
          </li>
        ))}
      </ul>
    </div>
  )
}
