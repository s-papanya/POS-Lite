import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, Kind } from '../../types/api'
import { Button, Card, ErrorText, Segmented } from '../../components/ui'

export function CategoriesSettings({ categories, reload }: { categories: Category[]; reload: () => void }) {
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

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => {
      await api.post('/categories', { name: name.trim(), kind })
      setName('')
    })
  }

  const list = categories.filter((c) => c.kind === kind)

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">หมวดรายรับ / รายจ่าย</h2>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'รายจ่าย' },
          { value: 'income', label: 'รายรับ' },
        ]}
      />
      <ul className="flex flex-wrap gap-2">
        {list.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => api.patch(`/categories/${c.id}`, { isActive: !c.isActive }))}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                c.isActive ? 'border-stone-300 bg-white' : 'border-dashed border-stone-300 text-stone-400 line-through'
              }`}
              title={c.isActive ? 'แตะเพื่อซ่อน' : 'แตะเพื่อแสดง'}
            >
              {c.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-stone-500">แตะที่หมวดเพื่อซ่อนหรือแสดงในหน้าบันทึก</p>
      <form onSubmit={onAdd} className="flex gap-2">
        <input
          className="field"
          placeholder={kind === 'expense' ? 'หมวดรายจ่ายใหม่' : 'หมวดรายรับใหม่'}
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
