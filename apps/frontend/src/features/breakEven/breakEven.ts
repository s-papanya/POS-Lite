// Break-even math for one store, for a month. Used for both the real figures and the what-if
// figures on the break-even page, so a change to an input recomputes instantly in the browser.
import type { BreakEvenCostKind, BreakEvenData } from '../../types/api'
import { formatMoney } from '../../utils/format'

/** One fixed-cost rule. `value` is baht (per month or per day) or a percent of sales (10 = 10%). */
export interface CostRule {
  id: number
  name: string
  kind: BreakEvenCostKind
  value: number
}

export interface Scenario {
  costs: CostRule[]
  daysInMonth: number
  /** Days the store opens in the month. */
  openDays: number
  /** Recorded expenses (ingredients, purchases) per baht of sales: 0.35 = 35%. */
  recordedCostRate: number
  /** Average sales on a day the store opens; null when not known yet. */
  averageDailySales: number | null
}

export type Verdict = 'good' | 'close' | 'loss' | 'unknown'

export interface BreakEven {
  /** All fixed costs in the month at `openDays` opening days. */
  monthlyFixed: number
  /** Share of each baht of sales that goes to costs that grow with sales (recorded costs + % rules). */
  variableRate: number
  /** What is left of each baht of sales to pay fixed costs: 1 − variableRate. */
  contributionRate: number
  /** Sales needed in the month / per opening day; null when no amount of sales is enough. */
  breakEvenMonthly: number | null
  breakEvenDaily: number | null
  projectedMonthlySales: number | null
  projectedMonthlyProfit: number | null
  /** How far sales can fall before a loss: (sales − break-even) ÷ sales. */
  marginOfSafety: number | null
  verdict: Verdict
}

/** Below this margin of safety a store is "เฉียด": a slightly weaker month turns it into a loss. */
export const CLOSE_MARGIN = 0.15
/** With fewer days of sales than this the average says little, so no verdict is given. */
export const MIN_SALES_DAYS = 7

/** Monthly amount of one rule; % rules are variable and count 0 here. */
export function monthlyAmount(rule: CostRule, s: Pick<Scenario, 'daysInMonth' | 'openDays'>): number {
  switch (rule.kind) {
    case 'monthly':
      return rule.value
    case 'daily':
      return rule.value * s.daysInMonth
    case 'perOpenDay':
      return rule.value * s.openDays
    case 'percentOfSales':
      return 0
  }
}

export function computeBreakEven(s: Scenario): BreakEven {
  const monthlyFixed = s.costs.reduce((sum, c) => sum + monthlyAmount(c, s), 0)
  const salesLinkedRate = s.costs.filter((c) => c.kind === 'percentOfSales').reduce((sum, c) => sum + c.value / 100, 0)
  const variableRate = s.recordedCostRate + salesLinkedRate
  const contributionRate = 1 - variableRate

  const possible = contributionRate > 0
  const breakEvenMonthly = possible ? monthlyFixed / contributionRate : null
  const breakEvenDaily = breakEvenMonthly !== null && s.openDays > 0 ? breakEvenMonthly / s.openDays : null

  const sales = s.averageDailySales
  const projectedMonthlySales = sales === null ? null : sales * s.openDays
  const projectedMonthlyProfit = projectedMonthlySales === null ? null : projectedMonthlySales * contributionRate - monthlyFixed
  const marginOfSafety =
    sales !== null && sales > 0 && breakEvenDaily !== null ? (sales - breakEvenDaily) / sales : null

  let verdict: Verdict
  if (sales === null || s.openDays <= 0) verdict = 'unknown'
  else if (!possible || projectedMonthlyProfit! < 0) verdict = 'loss'
  else if (marginOfSafety === null || marginOfSafety < CLOSE_MARGIN) verdict = 'close'
  else verdict = 'good'

  return {
    monthlyFixed,
    variableRate,
    contributionRate,
    breakEvenMonthly,
    breakEvenDaily,
    projectedMonthlySales,
    projectedMonthlyProfit,
    marginOfSafety,
    verdict,
  }
}

/** The real figures from the API, as a scenario the page can then change. */
export function scenarioFromData(data: BreakEvenData): Scenario {
  const enoughSales = data.window.salesDays >= MIN_SALES_DAYS && data.window.averageDailySales !== null
  return {
    costs: data.fixedCosts.map((f) => ({
      id: f.id,
      name: f.name,
      kind: f.kind,
      value: Number(f.kind === 'percentOfSales' ? f.rate : f.amount) || 0,
    })),
    daysInMonth: data.month.daysInMonth,
    openDays: data.month.openDays,
    recordedCostRate: data.window.recordedCostRate ?? 0,
    averageDailySales: enoughSales ? Number(data.window.averageDailySales) : null,
  }
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  good: 'คุ้ม',
  close: 'เฉียด',
  loss: 'ขาดทุน',
  unknown: 'ยังบอกไม่ได้',
}

export interface Explanation {
  headline: string
  /** Why: the figures behind the verdict. */
  reasons: string[]
  /** What would change it (only when it is close or a loss). */
  advice: string[]
}

const baht = (v: number) => `${formatMoney(Math.round(Math.abs(v)))} บาท`
const pct = (ratio: number) => `${Math.round(ratio * 100)}%`

/** Plain-language Thai verdict with its reasons. */
export function explain(s: Scenario, r: BreakEven): Explanation {
  const reasons: string[] = []
  const advice: string[] = []
  const sales = s.averageDailySales

  let headline: string
  if (r.breakEvenMonthly === null) {
    headline = 'ต้นทุนต่อการขายสูงกว่ายอดขาย ขายมากเท่าไหร่ก็ไม่คุ้มทุน'
  } else if (s.openDays <= 0) {
    headline = 'ใส่จำนวนวันที่เปิดร้านต่อเดือนก่อน จึงจะคำนวณยอดขายต่อวันได้'
  } else if (sales === null && r.monthlyFixed === 0) {
    headline = 'ยังไม่มีค่าใช้จ่ายคงที่และข้อมูลยอดขายยังน้อย ตั้งค่าใช้จ่ายคงที่ หรือลองใส่ตัวเลขด้านล่าง'
  } else if (sales === null) {
    headline = `ต้องขายให้ได้วันละ ${baht(r.breakEvenDaily!)} จึงจะคุ้มทุน (ข้อมูลยอดขายยังน้อย ลองใส่ยอดขายที่คาดไว้)`
  } else if (r.verdict === 'good') {
    headline = `คุ้มที่จะเปิดต่อ ขายได้เกินจุดคุ้มทุนวันละ ${baht(sales - r.breakEvenDaily!)}`
  } else if (r.verdict === 'close') {
    headline = `เฉียดจุดคุ้มทุน ขายเกินมาแค่วันละ ${baht(sales - r.breakEvenDaily!)} ยอดตกลงนิดเดียวก็ขาดทุน`
  } else {
    headline = `ยอดขายยังไม่ถึงจุดคุ้มทุน ขาดอีกวันละ ${baht(r.breakEvenDaily! - sales)}`
  }

  if (sales !== null && r.breakEvenDaily !== null) {
    reasons.push(`ขายเฉลี่ยวันละ ${baht(sales)} ต้องขายวันละ ${baht(r.breakEvenDaily)} จึงจะคุ้มทุน`)
  }
  if (r.contributionRate > 0) {
    reasons.push(
      `ต้นทุนที่เพิ่มตามยอดขาย (วัตถุดิบ ค่า GP ฯลฯ) ${pct(r.variableRate)} ขายได้ 100 บาท เหลือไว้จ่ายค่าใช้จ่ายคงที่ ${Math.round(r.contributionRate * 100)} บาท`,
    )
  } else {
    reasons.push(`ต้นทุนที่เพิ่มตามยอดขาย (วัตถุดิบ ค่า GP ฯลฯ) ${pct(r.variableRate)} ของยอดขาย ไม่เหลือไว้จ่ายค่าใช้จ่ายคงที่เลย`)
  }
  const biggest = [...s.costs].sort((a, b) => monthlyAmount(b, s) - monthlyAmount(a, s))[0]
  if (r.monthlyFixed > 0) {
    const big = biggest && monthlyAmount(biggest, s) > 0 ? ` ก้อนใหญ่สุดคือ ${biggest.name} ${baht(monthlyAmount(biggest, s))}` : ''
    reasons.push(`ค่าใช้จ่ายคงที่เดือนละ ${baht(r.monthlyFixed)}${big}`)
  } else {
    reasons.push('ยังไม่มีค่าใช้จ่ายคงที่ (ตั้งได้ที่ ตั้งค่า → ค่าใช้จ่ายคงที่)')
  }
  reasons.push(`เปิดร้านเดือนละ ${s.openDays} วัน`)
  if (r.projectedMonthlyProfit !== null && s.openDays > 0) {
    reasons.push(
      `ถ้าขายแบบนี้ทั้งเดือน จะ${r.projectedMonthlyProfit >= 0 ? 'กำไร' : 'ขาดทุน'}ประมาณเดือนละ ${baht(r.projectedMonthlyProfit)}`,
    )
  }

  if (sales !== null && s.openDays > 0 && (r.verdict === 'loss' || r.verdict === 'close')) {
    if (r.breakEvenDaily !== null) {
      // Sales per day that give a CLOSE_MARGIN cushion: break-even ÷ (1 − margin).
      const target = r.verdict === 'loss' ? r.breakEvenDaily : r.breakEvenDaily / (1 - CLOSE_MARGIN)
      advice.push(
        r.verdict === 'loss'
          ? `ขายเพิ่มอีกวันละ ${baht(target - sales)}${sales > 0 ? ` (${pct((target - sales) / sales)})` : ''} ก็จะคุ้มทุน`
          : `ถ้าขายได้วันละ ${baht(target)} ขึ้นไป จะมีกำไรเผื่อไว้ ${pct(CLOSE_MARGIN)}`,
      )
    }
    if (r.verdict === 'loss' && r.contributionRate > 0) {
      advice.push(`หรือลดค่าใช้จ่ายคงที่ลงเดือนละ ${baht(r.projectedMonthlyProfit!)}`)
      const covered = (r.projectedMonthlySales! * r.contributionRate) / r.monthlyFixed
      if (covered > 0 && r.monthlyFixed > 0) {
        advice.push(
          `ตอนนี้ยอดขายยังช่วยจ่ายค่าใช้จ่ายคงที่ได้ ${pct(Math.min(covered, 1))} ถ้าปิดร้านแต่ค่าเช่าหรือค่าใช้จ่ายอื่นยังต้องจ่ายต่อ อาจขาดทุนมากกว่าเปิดไว้`,
        )
      }
    }
    if (r.contributionRate > 0 && r.contributionRate < 0.5) {
      advice.push(`ต้นทุนที่เพิ่มตามยอดขายเกินครึ่งของยอดขาย ลองขึ้นราคาหรือลดต้นทุนต่อชิ้น`)
    }
    const perOpenDay = s.costs.filter((c) => c.kind === 'perOpenDay').reduce((sum, c) => sum + c.value, 0)
    if (perOpenDay > 0 && sales * r.contributionRate < perOpenDay) {
      advice.push(
        `แต่ละวันที่เปิด ยอดขายไม่พอจ่ายค่าใช้จ่ายรายวัน (${baht(perOpenDay)}) วันที่ขายได้น้อยกว่าวันละ ${baht(perOpenDay / r.contributionRate)} ปิดร้านจะขาดทุนน้อยกว่า`,
      )
    }
  }

  return { headline, reasons, advice }
}
