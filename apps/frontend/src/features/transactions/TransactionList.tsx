import { Link } from 'react-router'
import type { Transaction } from '../../types/api'
import { formatMoney, formatTime } from '../../utils/format'
import { detailText } from './details'

/** Tappable list of transactions; each row opens the edit screen. */
export function TransactionList({ transactions, showStore }: { transactions: Transaction[]; showStore: boolean }) {
  return (
    <ul className="divide-y divide-stone-100">
      {transactions.map((t) => {
        const details = detailText(t)
        return (
          <li key={t.id}>
            <Link to={`/transactions/${t.id}`} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-medium">{t.categoryName}</p>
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
