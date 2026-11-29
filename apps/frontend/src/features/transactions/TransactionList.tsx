import { Link } from 'react-router'
import type { Transaction } from '../../types/api'
import { formatMoney } from '../../utils/format'

/** Tappable list of transactions; each row opens the edit screen. */
export function TransactionList({ transactions, showStore }: { transactions: Transaction[]; showStore: boolean }) {
  return (
    <ul className="divide-y divide-stone-100">
      {transactions.map((t) => (
        <li key={t.id}>
          <Link to={`/transactions/${t.id}`} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-medium">{t.categoryName}</p>
              <p className="truncate text-sm text-stone-500">
                {[showStore ? t.storeName : null, t.note].filter(Boolean).join(' · ') || ' '}
              </p>
            </div>
            <span className={`shrink-0 font-semibold tabular-nums ${t.kind === 'income' ? 'text-income' : 'text-expense'}`}>
              {t.kind === 'income' ? '+' : '−'}
              {formatMoney(t.amount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
