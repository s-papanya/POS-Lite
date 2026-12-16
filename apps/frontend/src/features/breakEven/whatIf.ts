// The what-if inputs on the break-even page: typed values applied over the real figures, never saved.
import type { Scenario } from './breakEven'

/** The what-if inputs as typed (strings, so "1." or an empty field can be edited freely). */
export interface WhatIfValues {
  sales: string
  openDays: string
  costRate: string
  costs: Record<number, string>
}

export const round = (v: number, digits = 2) => String(Math.round(v * 10 ** digits) / 10 ** digits)

export function valuesFromScenario(s: Scenario): WhatIfValues {
  return {
    sales: s.averageDailySales === null ? '' : round(s.averageDailySales, 0),
    openDays: String(s.openDays),
    costRate: round(s.recordedCostRate * 100, 1),
    costs: Object.fromEntries(s.costs.map((c) => [c.id, round(c.value)])),
  }
}

const num = (text: string) => {
  const v = Number(text.trim().replace(/,/g, ''))
  return text.trim() !== '' && Number.isFinite(v) && v >= 0 ? v : null
}

/** Applies the typed values to the real scenario; a blank or invalid field keeps the real value. */
export function applyWhatIf(real: Scenario, v: WhatIfValues): Scenario {
  const openDays = num(v.openDays)
  const costRate = num(v.costRate)
  return {
    ...real,
    averageDailySales: v.sales.trim() === '' ? real.averageDailySales : (num(v.sales) ?? real.averageDailySales),
    openDays: openDays === null ? real.openDays : Math.min(Math.round(openDays), real.daysInMonth),
    recordedCostRate: costRate === null ? real.recordedCostRate : costRate / 100,
    costs: real.costs.map((c) => ({ ...c, value: num(v.costs[c.id] ?? '') ?? c.value })),
  }
}
