import { ApiError } from '../../services/api'
import type { Category, Transaction } from '../../types/api'

/**
 * The same rule as the server's duplicate check: same store, date and amount, and the same category
 * or one is the other's parent (หมู vs วัตถุดิบ). Different subcategories (หมู vs ไก่) are not alike.
 */
export function sameCategoryFamily(a: number, b: number, parentOf: Map<number, number | null>): boolean {
  return a === b || parentOf.get(a) === b || parentOf.get(b) === a
}

export const parentMap = (categories: Category[] | undefined) =>
  new Map((categories ?? []).map((c) => [c.id, c.parentId]))

const satang = (amount: string) => Math.round(Number(amount) * 100)

/** Ids of entries in the list that look like another entry in the same list. */
export function possibleDuplicateIds(transactions: Transaction[], categories: Category[] | undefined): Set<number> {
  const parentOf = parentMap(categories)
  const groups = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const key = `${t.storeId}|${t.date}|${satang(t.amount)}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  const ids = new Set<number>()
  for (const group of groups.values()) {
    group.forEach((a, i) =>
      group.slice(i + 1).forEach((b) => {
        if (sameCategoryFamily(a.categoryId, b.categoryId, parentOf)) ids.add(a.id).add(b.id)
      }),
    )
  }
  return ids
}

/**
 * For each row of a batch, the number (1-based) of an earlier row with the same category family and
 * amount, or null. Only a hint: the server does not compare rows of one batch with each other.
 */
export function repeatedRows(rows: { categoryId: number | null; amount: string }[], categories: Category[]): (number | null)[] {
  const parentOf = parentMap(categories)
  return rows.map((row, i) => {
    if (row.categoryId === null || !(Number(row.amount) > 0)) return null
    const earlier = rows.findIndex(
      (other, j) =>
        j < i &&
        other.categoryId !== null &&
        satang(other.amount) === satang(row.amount) &&
        sameCategoryFamily(other.categoryId, row.categoryId!, parentOf),
    )
    return earlier === -1 ? null : earlier + 1
  })
}

/** The saved entries a "Possible duplicate" answer lists, or null for any other error. */
export function duplicatesOf(err: unknown): Transaction[] | null {
  if (!(err instanceof ApiError) || err.status !== 409 || err.data.error !== 'Possible duplicate') return null
  return Array.isArray(err.data.duplicates) ? (err.data.duplicates as Transaction[]) : null
}
