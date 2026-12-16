import { describe, expect, it } from 'vitest'
import type { BreakEvenData } from '../../types/api'
import { computeBreakEven, explain, scenarioFromData, type Scenario } from './breakEven'

// Rent 9,000/month, wages 300 per opening day, electricity 100 every day, 10% GP,
// ingredients 30% of sales; open 25 of 31 days.
const base = (averageDailySales: number | null, changes: Partial<Scenario> = {}): Scenario => ({
  costs: [
    { id: 1, name: 'ค่าเช่า', kind: 'monthly', value: 9000 },
    { id: 2, name: 'ค่าจ้าง', kind: 'perOpenDay', value: 300 },
    { id: 3, name: 'ค่าไฟ', kind: 'daily', value: 100 },
    { id: 4, name: 'GP', kind: 'percentOfSales', value: 10 },
  ],
  daysInMonth: 31,
  openDays: 25,
  recordedCostRate: 0.3,
  averageDailySales,
  ...changes,
})

describe('computeBreakEven', () => {
  it('splits costs into fixed (per month, per day, per opening day) and variable (% of sales)', () => {
    const r = computeBreakEven(base(2000))
    expect(r.monthlyFixed).toBe(9000 + 100 * 31 + 300 * 25) // 19,600
    expect(r.variableRate).toBeCloseTo(0.4) // 30% recorded + 10% GP
    expect(r.contributionRate).toBeCloseTo(0.6)
    expect(r.breakEvenMonthly).toBeCloseTo(19600 / 0.6) // 32,666.67
    expect(r.breakEvenDaily).toBeCloseTo(19600 / 0.6 / 25) // 1,306.67
  })

  it('is คุ้ม with a margin of safety of at least 15%', () => {
    const r = computeBreakEven(base(2000))
    expect(r.projectedMonthlySales).toBe(50000)
    expect(r.projectedMonthlyProfit).toBeCloseTo(50000 * 0.6 - 19600) // 10,400
    expect(r.marginOfSafety).toBeCloseTo((2000 - 1306.67) / 2000, 3) // ≈ 35%
    expect(r.verdict).toBe('good')
  })

  it('is เฉียด when profitable by less than 15%', () => {
    const r = computeBreakEven(base(1400))
    expect(r.projectedMonthlyProfit).toBeCloseTo(1400)
    expect(r.marginOfSafety).toBeCloseTo(0.0667, 3)
    expect(r.verdict).toBe('close')
  })

  it('is ขาดทุน below break-even', () => {
    const r = computeBreakEven(base(1000))
    expect(r.projectedMonthlyProfit).toBeCloseTo(-4600)
    expect(r.marginOfSafety).toBeLessThan(0)
    expect(r.verdict).toBe('loss')
  })

  it('has no break-even when costs that grow with sales reach 100%', () => {
    const r = computeBreakEven(base(5000, { recordedCostRate: 0.95 }))
    expect(r.breakEvenMonthly).toBeNull()
    expect(r.breakEvenDaily).toBeNull()
    expect(r.verdict).toBe('loss')
    expect(explain(base(5000, { recordedCostRate: 0.95 }), r).headline).toContain('ขายมากเท่าไหร่ก็ไม่คุ้มทุน')
  })

  it('scales per-opening-day costs with the days open (what-if)', () => {
    const r = computeBreakEven(base(2000, { openDays: 20 }))
    expect(r.monthlyFixed).toBe(9000 + 3100 + 300 * 20)
    expect(r.breakEvenDaily).toBeCloseTo(18100 / 0.6 / 20)
  })

  it('gives no verdict without sales figures or opening days, but still the target', () => {
    const noSales = computeBreakEven(base(null))
    expect(noSales.verdict).toBe('unknown')
    expect(noSales.breakEvenDaily).toBeCloseTo(1306.67, 1)
    expect(computeBreakEven(base(2000, { openDays: 0 }))).toMatchObject({ verdict: 'unknown', breakEvenDaily: null })
  })

  it('without fixed costs any sale above variable cost is profit', () => {
    const r = computeBreakEven(base(500, { costs: [] }))
    expect(r).toMatchObject({ monthlyFixed: 0, breakEvenMonthly: 0, breakEvenDaily: 0, marginOfSafety: 1, verdict: 'good' })
  })
})

describe('explain', () => {
  it('says how much more to sell, or how much fixed cost to cut, when losing money', () => {
    const s = base(1000)
    const e = explain(s, computeBreakEven(s))
    expect(e.headline).toBe('ยอดขายยังไม่ถึงจุดคุ้มทุน ขาดอีกวันละ 307 บาท')
    expect(e.reasons).toContain('ขายเฉลี่ยวันละ 1,000 บาท ต้องขายวันละ 1,307 บาท จึงจะคุ้มทุน')
    expect(e.reasons).toContain('ค่าใช้จ่ายคงที่เดือนละ 19,600 บาท ก้อนใหญ่สุดคือ ค่าเช่า 9,000 บาท')
    expect(e.reasons).toContain('ถ้าขายแบบนี้ทั้งเดือน จะขาดทุนประมาณเดือนละ 4,600 บาท')
    expect(e.advice).toContain('ขายเพิ่มอีกวันละ 307 บาท (31%) ก็จะคุ้มทุน')
    expect(e.advice).toContain('หรือลดค่าใช้จ่ายคงที่ลงเดือนละ 4,600 บาท')
    // 25 days × 1,000 × 60% = 15,000 of 19,600 fixed costs.
    expect(e.advice.some((a) => a.startsWith('ตอนนี้ยอดขายยังช่วยจ่ายค่าใช้จ่ายคงที่ได้ 77%'))).toBe(true)
  })

  it('handles a what-if of zero sales without a percentage', () => {
    const s = base(0)
    const e = explain(s, computeBreakEven(s))
    expect(computeBreakEven(s).verdict).toBe('loss')
    expect(e.advice).toContain('ขายเพิ่มอีกวันละ 1,307 บาท ก็จะคุ้มทุน')
    expect(e.advice.join(' ')).not.toMatch(/Infinity|NaN/)
  })

  it('warns when a day of sales does not even pay that day’s wages', () => {
    const s = base(400)
    const e = explain(s, computeBreakEven(s))
    expect(e.advice.some((a) => a.includes('วันที่ขายได้น้อยกว่าวันละ 500 บาท ปิดร้านจะขาดทุนน้อยกว่า'))).toBe(true)
  })

  it('asks for fixed costs or numbers instead of a 0-baht target when there is nothing to go on', () => {
    const s = base(null, { costs: [] })
    expect(explain(s, computeBreakEven(s)).headline).toContain('ยังไม่มีค่าใช้จ่ายคงที่และข้อมูลยอดขายยังน้อย')
    const withCosts = base(null)
    expect(explain(withCosts, computeBreakEven(withCosts)).headline).toContain('ต้องขายให้ได้วันละ 1,307 บาท')
  })

  it('gives the sales needed for a safe margin when close, and no advice when good', () => {
    const close = base(1400)
    expect(explain(close, computeBreakEven(close)).advice[0]).toBe('ถ้าขายได้วันละ 1,537 บาท ขึ้นไป จะมีกำไรเผื่อไว้ 15%')
    const good = base(2000)
    const e = explain(good, computeBreakEven(good))
    expect(e.headline).toBe('คุ้มที่จะเปิดต่อ ขายได้เกินจุดคุ้มทุนวันละ 693 บาท')
    expect(e.advice).toEqual([])
  })
})

describe('scenarioFromData', () => {
  const data = (salesDays: number): BreakEvenData => ({
    store: { id: 1, name: 'A', isActive: true, openWeekdays: [1, 2, 3, 4, 5, 6] },
    today: '2025-03-11',
    window: {
      from: '2024-12-11',
      to: '2025-03-10',
      days: 90,
      salesDays,
      income: '60000.00',
      expense: '18000.00',
      averageDailySales: '2000.00',
      recordedCostRate: 0.3,
    },
    month: { month: '2025-03', daysInMonth: 31, openDays: 25, closedDays: 1 },
    fixedCosts: [
      { id: 1, name: 'ค่าเช่า', categoryName: 'ค่าเช่า', kind: 'monthly', amount: '9000.00', rate: null },
      { id: 4, name: 'GP', categoryName: 'ค่าธรรมเนียม', kind: 'percentOfSales', amount: null, rate: '10.00' },
    ],
  })

  it('takes amounts, rates, opening days and the average from the API', () => {
    expect(scenarioFromData(data(30))).toEqual({
      costs: [
        { id: 1, name: 'ค่าเช่า', kind: 'monthly', value: 9000 },
        { id: 4, name: 'GP', kind: 'percentOfSales', value: 10 },
      ],
      daysInMonth: 31,
      openDays: 25,
      recordedCostRate: 0.3,
      averageDailySales: 2000,
    })
  })

  it('leaves the average out with fewer than 7 days of sales', () => {
    expect(scenarioFromData(data(6)).averageDailySales).toBeNull()
  })
})
