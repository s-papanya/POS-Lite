import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Category, CategoryKeyword, Kind, PendingQuickItem } from '../../types/api'
import { Button, Card, ErrorText, Label, Loading, PageTitle, Segmented } from '../../components/ui'
import { CategoryPicker } from '../../features/categories/CategoryPicker'
import { useCategories } from '../../features/categories/useCategories'
import { formatDate } from '../../utils/format'

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/
const QUANTITY_PATTERN = /^\d{1,9}(\.\d{1,3})?$/
const clean = (v: string) => v.replace(/,/g, '').trim()

function PendingItemCard({
  item,
  categories,
  onDone,
}: {
  item: PendingQuickItem
  categories: Category[]
  onDone: () => void
}) {
  const suggested = categories.find((c) => c.id === item.suggestedCategoryId)
  const [kind, setKind] = useState<Kind>(suggested?.kind ?? item.kind)
  const [categoryId, setCategoryId] = useState<number | null>(suggested?.id ?? null)
  const [name, setName] = useState(item.name)
  const [amount, setAmount] = useState(item.amount ? String(Number(item.amount)) : '')
  const [quantity, setQuantity] = useState(item.quantity ?? '')
  const [unit, setUnit] = useState(item.unit ?? '')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const kindCategories = categories.filter((c) => c.kind === kind && c.isActive)
  const selected = kindCategories.some((c) => c.id === categoryId) ? categoryId : null

  async function approve() {
    setError(null)
    const cleanAmount = clean(amount)
    const cleanQuantity = clean(quantity)
    if (selected === null) return setError('กรุณาเลือกหมวด')
    if (!AMOUNT_PATTERN.test(cleanAmount) || Number(cleanAmount) <= 0) return setError('กรุณากรอกจำนวนเงิน')
    if (cleanQuantity && (!QUANTITY_PATTERN.test(cleanQuantity) || Number(cleanQuantity) <= 0)) {
      return setError('กรุณากรอกจำนวนให้ถูกต้อง')
    }
    setBusy(true)
    try {
      await api.post(`/quick-entries/items/${item.id}/approve`, {
        name: name.trim(),
        categoryId: selected,
        amount: cleanAmount,
        quantity: cleanQuantity || null,
        unit: cleanQuantity ? unit.trim() || null : null,
        remember: remember && Boolean(name.trim()),
      })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
      setBusy(false)
    }
  }

  async function dismiss() {
    if (!window.confirm(`ไม่บันทึก "${item.name || item.sourceText}" ใช่ไหม`)) return
    setBusy(true)
    try {
      await api.post(`/quick-entries/items/${item.id}/dismiss`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-3">
      <div className="text-sm text-stone-500">
        <p>
          {item.storeName} · {formatDate(item.date)} · {item.createdByName ?? 'ไม่ทราบ'}
        </p>
        <p className="mt-1 rounded-lg bg-stone-50 px-2 py-1 text-stone-700">“{item.message}”</p>
        <p className="mt-1">
          ส่วนนี้: <span className="font-medium text-stone-800">{item.sourceText}</span>
        </p>
      </div>

      <Segmented
        value={kind}
        onChange={(k) => {
          setKind(k)
          setCategoryId(null)
        }}
        options={[
          { value: 'expense', label: 'รายจ่าย' },
          { value: 'income', label: 'รายรับ' },
        ]}
      />
      <CategoryPicker categories={kindCategories} value={selected} onChange={setCategoryId} />

      <div className="grid grid-cols-2 gap-3">
        <Label text="ชื่อรายการ">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </Label>
        <Label text="จำนวนเงิน (บาท)">
          <input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        </Label>
        <Label text="จำนวน (ไม่บังคับ)">
          <input className="field" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" />
        </Label>
        <Label text="หน่วย">
          <input className="field" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} />
        </Label>
      </div>

      {name.trim() && (
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" className="size-4 accent-brand" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          จำไว้: ครั้งหน้าถ้าพิมพ์ “{name.trim()}” ให้ลงหมวดนี้เลย
        </label>
      )}

      <ErrorText message={error} />
      <div className="flex gap-2">
        <Button onClick={approve} disabled={busy} className="flex-1">
          บันทึก
        </Button>
        <Button variant="danger" onClick={dismiss} disabled={busy}>
          ไม่บันทึก
        </Button>
      </div>
    </Card>
  )
}

function KeywordsCard() {
  const { data, error, reload } = useApi('quick-keywords', () =>
    api.get<{ keywords: CategoryKeyword[] }>('/quick-entries/keywords'),
  )
  const [open, setOpen] = useState(false)
  const keywords = data?.keywords ?? []

  async function remove(k: CategoryKeyword) {
    if (!window.confirm(`ลืมคำว่า "${k.keyword}" ใช่ไหม`)) return
    await api.delete(`/quick-entries/keywords/${k.id}`)
    reload()
  }

  return (
    <Card className="space-y-2">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between font-semibold">
        <span>คำที่จำไว้ ({keywords.length})</span>
        <span className="text-brand">{open ? 'ซ่อน' : 'ดู'}</span>
      </button>
      {open && (
        <>
          <p className="text-xs text-stone-500">
            ชื่อสินค้าที่ระบบจะลงหมวดให้เองเมื่อแม่พิมพ์ (ชื่อหมวดและหมวดย่อยจะถูกจับคู่ให้อยู่แล้ว)
          </p>
          <ErrorText message={error} />
          {keywords.length === 0 ? (
            <p className="py-2 text-sm text-stone-500">ยังไม่มี — จะเพิ่มเองเมื่อกดบันทึกพร้อมติ๊ก “จำไว้”</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {keywords.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-medium">{k.keyword}</span>
                    <span className="text-stone-500"> → {k.categoryName}</span>
                  </span>
                  <button type="button" onClick={() => remove(k)} className="text-expense">
                    ลบ
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  )
}

/** Admin: items from typed messages that the app could not file by itself. */
export function PendingPage() {
  const { categories, error: categoriesError } = useCategories()
  const { data, error, loading, reload } = useApi('quick-pending', () =>
    api.get<{ items: PendingQuickItem[] }>('/quick-entries/pending'),
  )

  return (
    <>
      <PageTitle>รายการรอตรวจ</PageTitle>
      <p className="text-sm text-stone-500">
        รายการจากข้อความที่ระบบไม่แน่ใจว่าลงหมวดไหน หรือไม่พบราคา เลือกหมวดแล้วกดบันทึก
      </p>
      <ErrorText message={error ?? categoriesError} />
      {(loading || !categories) && !data && <Loading />}
      {data && categories && data.items.length === 0 && (
        <Card className="py-6 text-center text-stone-500">ไม่มีรายการรอตรวจ 🎉</Card>
      )}
      {data &&
        categories &&
        data.items.map((item) => <PendingItemCard key={`${item.id}:${item.suggestedCategoryId}`} item={item} categories={categories} onDone={reload} />)}
      <KeywordsCard />
    </>
  )
}
