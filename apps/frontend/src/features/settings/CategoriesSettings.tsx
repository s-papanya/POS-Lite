import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, Kind } from '../../types/api'
import { Button, Card, ErrorText, Loading, Segmented } from '../../components/ui'
import { useCategories } from '../categories/useCategories'

function ToggleChip({ category, busy, onToggle, small }: { category: Category; busy: boolean; onToggle: () => void; small?: boolean }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onToggle}
      title={category.isActive ? 'แตะเพื่อซ่อน' : 'แตะเพื่อแสดง'}
      className={`rounded-full border ${small ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm font-medium'} ${
        category.isActive ? 'border-stone-300 bg-white' : 'border-dashed border-stone-300 text-stone-400 line-through'
      }`}
    >
      {category.name}
    </button>
  )
}

function CategoriesCard({ categories, reload }: { categories: Category[]; reload: () => void }) {
  const [kind, setKind] = useState<Kind>('expense')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  const toggle = (c: Category) => run(() => api.patch(`/categories/${c.id}`, { isActive: !c.isActive }))

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => {
      await api.post('/categories', { name: name.trim(), kind })
      setName('')
    })
  }

  function addSub(parent: Category) {
    const subName = window.prompt(`ชื่อหมวดย่อยของ "${parent.name}" เช่น หมู, ผัก`)?.trim()
    if (subName) run(() => api.post('/categories', { name: subName, parentId: parent.id }))
  }

  const topLevel = categories.filter((c) => c.kind === kind && c.parentId === null)

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-semibold">หมวดรายรับ / รายจ่าย</h2>
        <p className="text-xs text-stone-500">
          เพิ่มหมวดย่อยเพื่อให้รายงานละเอียดขึ้น เช่น วัตถุดิบ › หมู, ผัก · แตะที่ชื่อหมวดเพื่อซ่อนหรือแสดง
        </p>
      </div>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'รายจ่าย' },
          { value: 'income', label: 'รายรับ' },
        ]}
      />
      <ul className="divide-y divide-stone-100">
        {topLevel.map((parent) => {
          const children = categories.filter((c) => c.parentId === parent.id)
          return (
            <li key={parent.id} className="space-y-1.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <ToggleChip category={parent} busy={busy} onToggle={() => toggle(parent)} />
                <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => addSub(parent)} disabled={busy}>
                  + หมวดย่อย
                </Button>
              </div>
              {children.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pl-4">
                  {children.map((c) => (
                    <ToggleChip key={c.id} small category={c} busy={busy} onToggle={() => toggle(c)} />
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <form onSubmit={onAdd} className="flex gap-2">
        <input
          className="field"
          placeholder={kind === 'expense' ? 'หมวดรายจ่ายหลักใหม่' : 'หมวดรายรับหลักใหม่'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
        />
        <Button type="submit" className="shrink-0" disabled={busy || !name.trim()}>
          เพิ่ม
        </Button>
      </form>
      <ErrorText message={error} />
    </Card>
  )
}

/** Settings section: add categories and subcategories, hide or show them (admin). */
export function CategoriesSettings() {
  const { categories, error, reload } = useCategories()
  if (!categories) return error ? <ErrorText message={error} /> : <Loading />
  return <CategoriesCard categories={categories} reload={reload} />
}
