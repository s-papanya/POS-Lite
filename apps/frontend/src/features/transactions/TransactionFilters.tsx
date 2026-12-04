import { useEffect, useState } from 'react'
import { Card, Segmented } from '../../components/ui'
import type { Kind, PaymentMethod } from '../../types/api'
import { useCategories } from '../categories/useCategories'
import { paymentMethodLabel } from './details'
import { activeFilterCount, type HistoryFilters } from './search'

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        selected ? 'border-brand bg-brand-soft font-medium text-brand-dark' : 'border-stone-300 bg-white text-stone-700'
      }`}
    >
      {children}
    </button>
  )
}

/** Search box; reports the text after the user pauses typing. */
export function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const [text, setText] = useState(value)
  // Follow outside changes (e.g. "ล้างตัวกรอง", or back/forward in the browser).
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value)
  }
  useEffect(() => {
    if (text === value) return
    const timer = setTimeout(() => onChange(text), 300)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  return (
    <div className="relative">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        enterKeyHint="search"
        aria-label="ค้นหารายการ"
        placeholder="ค้นหา เช่น หมู, ตลาดไท, Grab, 500"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onChange(text)
            e.currentTarget.blur()
          }
        }}
        className="w-full rounded-2xl border border-stone-200 bg-white py-3 pr-3 pl-10 shadow-sm outline-none focus:border-brand"
      />
    </div>
  )
}

const paymentMethods = Object.keys(paymentMethodLabel) as PaymentMethod[]

/** Kind, category, payment method and period. */
export function FilterPanel({
  filters,
  onChange,
}: {
  filters: HistoryFilters
  onChange: (patch: Partial<HistoryFilters>) => void
}) {
  const { categories } = useCategories()
  // Main categories only (a main category includes its subcategories). Hidden ones stay listed when
  // selected, so a filter from an old link is still visible and can be cleared.
  const mainCategories = (categories ?? []).filter(
    (c) =>
      c.parentId === null &&
      (c.isActive || c.id === filters.categoryId) &&
      (filters.kind === null || c.kind === filters.kind),
  )

  return (
    <Card className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-stone-600">ช่วงเวลา</p>
        <Segmented
          value={filters.scope}
          onChange={(scope) => onChange({ scope })}
          options={[
            { value: 'month', label: 'รายเดือน' },
            { value: 'year', label: 'ย้อนหลัง 1 ปี' },
          ]}
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-medium text-stone-600">ประเภท</p>
        <Segmented<'all' | Kind>
          value={filters.kind ?? 'all'}
          onChange={(kind) => {
            const next = kind === 'all' ? null : kind
            const category = categories?.find((c) => c.id === filters.categoryId)
            // A category of the other kind can never match, so drop it.
            onChange({ kind: next, ...(category && next && category.kind !== next ? { categoryId: null } : {}) })
          }}
          options={[
            { value: 'all', label: 'ทั้งหมด' },
            { value: 'income', label: 'รายรับ', activeClass: 'bg-income text-white shadow-sm' },
            { value: 'expense', label: 'รายจ่าย', activeClass: 'bg-expense text-white shadow-sm' },
          ]}
        />
      </div>

      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium text-stone-600">หมวด</legend>
        <div className="flex flex-wrap gap-2">
          {mainCategories.map((c) => (
            <Chip
              key={c.id}
              selected={filters.categoryId === c.id}
              onClick={() => onChange({ categoryId: filters.categoryId === c.id ? null : c.id })}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium text-stone-600">ชำระด้วย</legend>
        <div className="flex flex-wrap gap-2">
          {paymentMethods.map((m) => (
            <Chip
              key={m}
              selected={filters.paymentMethod === m}
              onClick={() => onChange({ paymentMethod: filters.paymentMethod === m ? null : m })}
            >
              {paymentMethodLabel[m]}
            </Chip>
          ))}
        </div>
      </fieldset>
    </Card>
  )
}

/** "ตัวกรอง (2)" toggle. */
export function FilterButton({ filters, open, onClick }: { filters: HistoryFilters; open: boolean; onClick: () => void }) {
  const count = activeFilterCount(filters) + (filters.scope === 'year' ? 1 : 0)
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={`shrink-0 rounded-xl border px-3 py-1.5 text-sm font-medium ${
        count > 0 ? 'border-brand bg-brand-soft text-brand-dark' : 'border-stone-300 bg-white text-stone-700'
      }`}
    >
      ตัวกรอง{count > 0 ? ` (${count})` : ''}
    </button>
  )
}
