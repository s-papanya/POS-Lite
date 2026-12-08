import { Link } from 'react-router'
import type { Transaction } from '../../types/api'
import { formatMoney, formatTime } from '../../utils/format'
import { detailText } from './details'
import { possibleDuplicateIds } from './duplicates'
import { useCategories } from '../categories/useCategories'

/**
 * Tappable list of transactions; each row opens the edit screen. Entries that look like another one
 * in the list (same store, date, amount and category) get an "อาจซ้ำ" badge, so double recordings stand out.
 */
export function TransactionList({ transactions, showStore }: { transactions: Transaction[]; showStore: boolean }) {
  const { categories } = useCategories()
  const duplicateIds = possibleDuplicateIds(transactions, categories)
  return (
    <ul className="divide-y divide-stone-100">
      {transactions.map((t) => {
        const details = detailText(t)
        return (
          <li key={t.id}>
            <Link to={`/transactions/${t.id}`} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{t.categoryName}</span>
                  {duplicateIds.has(t.id) && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">อาจซ้ำ</span>
                  )}
                </p>
                <p className="truncate text-sm text-stone-500">
                  {[showStore ? t.storeName : null, details, t.note].filter(Boolean).join(' · ') || ' '}
                </p>
                <p className="truncate text-xs text-stone-400">
                  บันทึกโดย {t.createdByName ?? 'ไม่ทราบ'} · {formatTime(t.createdAt)} น.
                  {t.updatedAt ? ` · แก้ไขโดย ${t.updatedByName ?? 'ไม่ทราบ'}` : ''}
                </p>
              </div>
              <span className={`shrink-0 font-semibold tabular-nums ${t.kind === 'income' ? 'text-income' : 'text-expense'}`}>
                {t.kind === 'income' ? '+' : '−'}
                {formatMoney(t.amount)}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
