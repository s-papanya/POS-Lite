import { describe, expect, it } from 'vitest'
import { ApiError } from '../../services/api'
import type { Category, Transaction } from '../../types/api'
import { duplicatesOf, possibleDuplicateIds, repeatedRows } from './duplicates'

const category = (id: number, parentId: number | null = null): Category =>
  ({ id, name: `c${id}`, kind: 'expense', parentId, isActive: true }) as Category

// 1 = วัตถุดิบ, 2 = วัตถุดิบ › หมู, 3 = วัตถุดิบ › ไก่, 4 = ค่าแก๊ส
const CATEGORIES = [category(1), category(2, 1), category(3, 1), category(4)]

const entry = (id: number, categoryId: number, amount: string, extra: Partial<Transaction> = {}) =>
  ({ id, storeId: 1, date: '2026-12-01', categoryId, amount, ...extra }) as Transaction

describe('possible duplicates in a list', () => {
  it('flags the same store, date, amount and category family', () => {
    const ids = possibleDuplicateIds(
      [
        entry(1, 4, '400.00'),
        entry(2, 4, '400.00'), // same as 1
        entry(3, 2, '500.00'),
        entry(4, 1, '500.00'), // main category of 3
        entry(5, 3, '700.00'),
        entry(6, 2, '700.00'), // หมู vs ไก่: different
        entry(7, 4, '400.00', { date: '2026-12-02' }),
        entry(8, 4, '400.00', { storeId: 2 }),
      ],
      CATEGORIES,
    )
    expect([...ids].sort()).toEqual([1, 2, 3, 4])
  })
})

describe('repeated rows in a batch', () => {
  it('points at the earlier row with the same category family and amount', () => {
    expect(
      repeatedRows(
        [
          { categoryId: 2, amount: '500' },
          { categoryId: 3, amount: '500' },
          { categoryId: 1, amount: '500.00' },
          { categoryId: 4, amount: '' },
          { categoryId: 4, amount: '' },
        ],
        CATEGORIES,
      ),
    ).toEqual([null, null, 1, null, null])
  })
})

describe('duplicatesOf', () => {
  it('reads only a "Possible duplicate" answer', () => {
    const list = [entry(1, 4, '400.00')]
    expect(duplicatesOf(new ApiError(409, 'x', { error: 'Possible duplicate', duplicates: list }))).toEqual(list)
    expect(duplicatesOf(new ApiError(409, 'x', { error: 'Already exists' }))).toBeNull()
    expect(duplicatesOf(new Error('x'))).toBeNull()
  })
})
