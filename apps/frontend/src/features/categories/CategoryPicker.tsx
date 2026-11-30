import type { Category } from '../../types/api'

function Chip({ selected, onClick, children, small }: { selected: boolean; onClick: () => void; children: string; small?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full border transition ${small ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} ${
        selected ? 'border-brand bg-brand-soft font-medium text-brand-dark' : 'border-stone-300 bg-white text-stone-700'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Pick a top-level category, then optionally one of its subcategories.
 * `categories` should already be filtered to one kind and to the visible ones.
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: Category[]
  value: number | null
  onChange: (id: number) => void
}) {
  const selected = categories.find((c) => c.id === value)
  const parentId = selected ? (selected.parentId ?? selected.id) : null
  const topLevel = categories.filter((c) => c.parentId === null)
  const children = categories.filter((c) => c.parentId !== null && c.parentId === parentId)

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-stone-600">หมวด</legend>
      <div className="flex flex-wrap gap-2">
        {topLevel.map((c) => (
          <Chip key={c.id} selected={parentId === c.id} onClick={() => onChange(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      {children.length > 0 && parentId !== null && (
        <div className="rounded-xl bg-stone-50 p-2">
          <p className="mb-1.5 text-xs font-medium text-stone-500">หมวดย่อย (ไม่บังคับ)</p>
          <div className="flex flex-wrap gap-1.5">
            <Chip small selected={value === parentId} onClick={() => onChange(parentId)}>
              ไม่ระบุ
            </Chip>
            {children.map((c) => (
              <Chip small key={c.id} selected={value === c.id} onClick={() => onChange(c.id)}>
                {c.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </fieldset>
  )
}
