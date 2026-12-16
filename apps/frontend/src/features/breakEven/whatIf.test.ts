import { describe, expect, it } from 'vitest'
import type { Scenario } from './breakEven'
import { applyWhatIf, valuesFromScenario } from './whatIf'

const real: Scenario = {
  costs: [
    { id: 1, name: 'ค่าเช่า', kind: 'monthly', value: 9000 },
    { id: 4, name: 'GP', kind: 'percentOfSales', value: 10 },
  ],
  daysInMonth: 31,
  openDays: 25,
  recordedCostRate: 0.3125,
  averageDailySales: 1999.6,
}

describe('what-if', () => {
  it('starts from the real figures, rounded for typing', () => {
    expect(valuesFromScenario(real)).toEqual({ sales: '2000', openDays: '25', costRate: '31.3', costs: { 1: '9000', 4: '10' } })
  })

  it('applies typed rent, days open and cost %', () => {
    const v = { ...valuesFromScenario(real), openDays: '20', costRate: '35', costs: { 1: '12,000', 4: '10' } }
    expect(applyWhatIf(real, v)).toMatchObject({
      openDays: 20,
      recordedCostRate: 0.35,
      costs: [{ id: 1, value: 12000 }, { id: 4, value: 10 }],
    })
  })

  it('keeps the real value for blank or invalid fields and caps days open at the month', () => {
    const v = { sales: '', openDays: '40', costRate: 'abc', costs: { 1: '', 4: '-5' } }
    expect(applyWhatIf(real, v)).toEqual({ ...real, openDays: 31 })
  })

  it('lets the owner type expected sales when there is no average yet', () => {
    const v = { ...valuesFromScenario({ ...real, averageDailySales: null }), sales: '1500' }
    expect(v.sales).toBe('1500')
    expect(applyWhatIf({ ...real, averageDailySales: null }, v).averageDailySales).toBe(1500)
  })
})
