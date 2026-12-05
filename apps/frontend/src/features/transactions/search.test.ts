import { describe, expect, it } from 'vitest'
import type { Transaction } from '../../types/api'
import { dateRangeOf, filtersFromParams, filtersToParams, isFiltered, totalsOf } from './search'

const TODAY = '2026-12-04'

describe('history filters in the URL', () => {
  it('defaults to the current month with no filters', () => {
    const f = filtersFromParams(new URLSearchParams(), TODAY)
    expect(f).toEqual({ q: '', kind: null, categoryId: null, paymentMethod: null, scope: 'month', month: '2026-12' })
    expect(filtersToParams(f, TODAY)).toEqual({})
    expect(isFiltered(f)).toBe(false)
  })

  it('round-trips every filter', () => {
    const params = new URLSearchParams({ q: 'หมู', kind: 'expense', cat: '5', pay: 'cash', month: '2026-10' })
    const f = filtersFromParams(params, TODAY)
    expect(f).toMatchObject({ q: 'หมู', kind: 'expense', categoryId: 5, paymentMethod: 'cash', month: '2026-10' })
    expect(filtersToParams(f, TODAY)).toEqual({ q: 'หมู', kind: 'expense', cat: '5', pay: 'cash', month: '2026-10' })
    expect(isFiltered(f)).toBe(true)
  })

  it('ignores invalid values from a hand-edited URL', () => {
    const f = filtersFromParams(new URLSearchParams({ kind: 'x', cat: '-1', pay: 'gold', month: '2026-1', scope: 'z' }), TODAY)
    expect(f).toMatchObject({ kind: null, categoryId: null, paymentMethod: null, month: '2026-12', scope: 'month' })
  })

  it('the year scope covers the last 365 days up to today', () => {
    const f = filtersFromParams(new URLSearchParams({ scope: 'year' }), TODAY)
    expect(dateRangeOf(f, TODAY)).toEqual({ from: '2025-12-05', to: '2026-12-04' })
    expect(filtersToParams(f, TODAY)).toEqual({ scope: 'year' })
  })

  it('a month scope covers that calendar month', () => {
    expect(dateRangeOf(filtersFromParams(new URLSearchParams({ month: '2026-02' }), TODAY), TODAY)).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    })
  })
})

describe('totalsOf', () => {
  const t = (kind: 'income' | 'expense', amount: string) => ({ kind, amount }) as Transaction

  it('adds exactly in satang', () => {
    expect(totalsOf([t('income', '0.10'), t('income', '0.20'), t('expense', '1234.5'), t('expense', '1')])).toEqual({
      income: '0.30',
      expense: '1235.50',
    })
  })

  it('is zero for no entries', () => {
    expect(totalsOf([])).toEqual({ income: '0.00', expense: '0.00' })
  })
})
