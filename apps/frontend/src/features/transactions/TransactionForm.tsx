import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, Kind, Transaction } from '../../types/api'
import { Button, ErrorText, Label, Segmented } from '../../components/ui'
import { formatMoney, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'

interface Props {
  categories: Category[]
  /** When set, the form edits this transaction instead of creating a new one. */
  initial?: Transaction
  onSaved?: (transaction: Transaction) => void
  onDeleted?: () => void
}

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

export function TransactionForm({ categories, initial, onSaved, onDeleted }: Props) {
  const { activeStores, stores, selectedStoreId } = useStores()
  const defaultStoreId = initial?.storeId ?? selectedStoreId ?? (activeStores.length === 1 ? activeStores[0].id : undefined)

  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'income')
  const [storeId, setStoreId] = useState<number | ''>(defaultStoreId ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null)
  const [amount, setAmount] = useState(initial ? String(Number(initial.amount)) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const storeOptions = stores.filter((s) => s.isActive || s.id === initial?.storeId)
  const kindCategories = categories.filter(
    (c) => c.kind === kind && (c.isActive || c.id === initial?.categoryId),
  )
  // The first category (e.g. "ยอดขาย") is preselected so a daily sales total is one tap + amount.
  const effectiveCategoryId =
    categoryId !== null && kindCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (kindCategories[0]?.id ?? null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(null)
    const cleanAmount = amount.replace(/,/g, '').trim()
    if (storeId === '') return setError('กรุณาเลือกร้าน')
    if (effectiveCategoryId === null) return setError('กรุณาเลือกหมวด')
    if (!AMOUNT_PATTERN.test(cleanAmount) || Number(cleanAmount) <= 0) {
      return setError('กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)')
    }

    const body = { storeId, date, categoryId: effectiveCategoryId, amount: cleanAmount, note: note.trim() || null }
    setBusy(true)
    try {
      const { transaction } = initial
        ? await api.put<{ transaction: Transaction }>(`/transactions/${initial.id}`, body)
        : await api.post<{ transaction: Transaction }>('/transactions', body)
      if (!initial) {
        setSaved(`บันทึกแล้ว: ${transaction.categoryName} ${formatMoney(transaction.amount)} บาท (${transaction.storeName})`)
        setAmount('')
        setNote('')
      }
      onSaved?.(transaction)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!initial || !window.confirm('ลบรายการนี้ใช่ไหม?')) return
    setBusy(true)
    try {
      await api.delete(`/transactions/${initial.id}`)
      onDeleted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'income', label: 'รายรับ', activeClass: 'bg-income text-white shadow-sm' },
          { value: 'expense', label: 'รายจ่าย / ต้นทุน', activeClass: 'bg-expense text-white shadow-sm' },
        ]}
      />

      <div className="grid grid-cols-2 gap-3">
        <Label text="ร้าน">
          <select
            className="field"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value ? Number(e.target.value) : '')}
            required
          >
            <option value="">เลือกร้าน</option>
            {storeOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Label>
        <Label text="วันที่">
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Label>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-stone-600">หมวด</legend>
        <div className="flex flex-wrap gap-2">
          {kindCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={effectiveCategoryId === c.id}
              onClick={() => setCategoryId(c.id)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                effectiveCategoryId === c.id
                  ? 'border-brand bg-brand-soft font-medium text-brand-dark'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </fieldset>

      <Label text="จำนวนเงิน (บาท)">
        <input
          className="field py-3 text-right text-2xl font-semibold"
          inputMode="decimal"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
      </Label>

      <Label text="หมายเหตุ (ไม่บังคับ)">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </Label>

      <ErrorText message={error} />
      {saved && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-income">
          {saved}
        </p>
      )}

      <Button type="submit" className="w-full py-3 text-lg" disabled={busy}>
        {busy ? 'กำลังบันทึก…' : initial ? 'บันทึกการแก้ไข' : 'บันทึก'}
      </Button>
      {initial && (
        <Button type="button" variant="danger" className="w-full" onClick={onDelete} disabled={busy}>
          ลบรายการนี้
        </Button>
      )}
    </form>
  )
}
