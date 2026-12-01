import { describe, expect, it } from 'vitest'
import { addDays, addMonths, dayOfMonth, isNegative, lastDayOf, monthRange, percentChange } from './format'

describe('dates', () => {
  it('addDays crosses month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('addMonths rolls over years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-06', -11)).toBe('2025-07')
  })

  it('monthRange and lastDayOf handle leap years', () => {
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(lastDayOf('2026-02')).toBe('2026-02-28')
    expect(lastDayOf('2026-04')).toBe('2026-04-30')
  })

  it('dayOfMonth', () => {
    expect(dayOfMonth('2026-11-05')).toBe(5)
  })
})

describe('percentChange', () => {
  it('compares with the previous value', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10)
    expect(percentChange(76, 100)).toBeCloseTo(-24)
  })
  it('treats a smaller loss as an improvement', () => {
    expect(percentChange(-50, -100)).toBeCloseTo(50)
  })
  it('has no percentage when the previous value is zero', () => {
    expect(percentChange(500, 0)).toBeNull()
  })
})

describe('isNegative', () => {
  it('reads the sign of decimal strings', () => {
    expect(isNegative('-0.01')).toBe(true)
    expect(isNegative('0.00')).toBe(false)
    expect(isNegative('12.50')).toBe(false)
  })
})
