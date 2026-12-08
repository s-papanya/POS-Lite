import { useRef, useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, Kind, PaymentMethod, Transaction } from '../../types/api'
import { useApi } from '../../hooks/useApi'
import { COMMON_CHANNELS, COMMON_UNITS, paymentMethodLabel } from './details'
import { Button, ErrorText, Label, Segmented } from '../../components/ui'
import { formatMoney, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'
import { CategoryPicker } from '../categories/CategoryPicker'
import { DuplicateWarning } from './DuplicateWarning'
import { duplicatesOf } from './duplicates'

interface Props {
  categories: Category[]
  /** When set, the form edits this transaction instead of creating a new one. */
  initial?: Transaction
  onSaved?: (transaction: Transaction) => void
  onDeleted?: () => void
}

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/
const QUANTITY_PATTERN = /^\d{1,9}(\.\d{1,3})?$/

const clean = (v: string) => v.replace(/,/g, '').trim()
const numberText = (v: string | null | undefined) => (v ? String(Number(v)) : '')

/** Previously used values plus common ones, without duplicates. */
const merge = (used: string[] | undefined, common: string[]) => [...new Set([...(used ?? []), ...common])]

interface Suggestions {
  suppliers: string[]
  units: string[]
  channels: string[]
}

export function TransactionForm({ categories, initial, onSaved, onDeleted }: Props) {
  const { activeStores, stores, selectedStoreId } = useStores()
  const defaultStoreId = initial?.storeId ?? selectedStoreId ?? (activeStores.length === 1 ? activeStores[0].id : undefined)

  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'income')
  const [storeId, setStoreId] = useState<number | ''>(defaultStoreId ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null)
  const [amount, setAmount] = useState(initial ? String(Number(initial.amount)) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [quantity, setQuantity] = useState(numberText(initial?.quantity))
  const [unit, setUnit] = useState(initial?.unit ?? '')
  const [unitPrice, setUnitPrice] = useState(numberText(initial?.unitPrice))
  const [supplier, setSupplier] = useState(initial?.supplier ?? '')
  const [channel, setChannel] = useState(initial?.channel ?? '')
  const [customerCount, setCustomerCount] = useState(initial?.customerCount != null ? String(initial.customerCount) : '')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>(initial?.paymentMethod ?? '')
  const hasDetails = Boolean(
    initial && (initial.quantity || initial.unit || initial.unitPrice || initial.supplier || initial.channel ||
      initial.customerCount != null || initial.paymentMethod),
  )
  const [showDetails, setShowDetails] = useState(hasDetails)
  const { data: suggestions } = useApi('transaction-suggestions', () =>
    api.get<Suggestions>('/transactions/suggestions'),
  )
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Blocks a second tap before the button re-renders as disabled.
  const saving = useRef(false)
  // The "possible duplicate" warning belongs to what was submitted; changing the entry hides it.
  const [warning, setWarning] = useState<{ key: string; duplicates: Transaction[] } | null>(null)

  const storeOptions = stores.filter((s) => s.isActive || s.id === initial?.storeId)
  const initialCategory = categories.find((c) => c.id === initial?.categoryId)
  // Hidden categories stay selectable only when editing an entry that already uses them.
  const kindCategories = categories.filter(
    (c) =>
      c.kind === kind &&
      (c.isActive || c.id === initialCategory?.id || c.id === initialCategory?.parentId),
  )
  // The first category (e.g. "ยอดขาย") is preselected so a daily sales total is one tap + amount.
  const effectiveCategoryId =
    categoryId !== null && kindCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (kindCategories.find((c) => c.parentId === null)?.id ?? null)

  // Amount ÷ bills = what one customer spends on average; shown live so the bill count has an obvious purpose.
  const billCount = Number(clean(customerCount))
  const averageTicket =
    /^\d{1,7}$/.test(clean(customerCount)) && billCount > 0 && AMOUNT_PATTERN.test(clean(amount)) && Number(clean(amount)) > 0
      ? Math.round((Number(clean(amount)) / billCount) * 100) / 100
      : null

  /** Quantity × unit price fills in the amount (it can still be edited, e.g. after a discount). */
  function updateLineTotal(nextQuantity: string, nextUnitPrice: string) {
    const q = clean(nextQuantity)
    const p = clean(nextUnitPrice)
    if (QUANTITY_PATTERN.test(q) && AMOUNT_PATTERN.test(p) && Number(q) > 0 && Number(p) > 0) {
      setAmount(String(Math.round(Number(q) * Number(p) * 100) / 100))
    }
  }

  function resetDetails() {
    setQuantity('')
    setUnitPrice('')
    setSupplier('')
    setChannel('')
    setCustomerCount('')
  }

  const entryKey = [kind, storeId, date, effectiveCategoryId, clean(amount), note.trim()].join('|')
  const shownDuplicates = warning?.key === entryKey ? warning.duplicates : null

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save(false)
  }

  /** "ไม่บันทึก" on the warning: the entry was already recorded, so it is cleared. */
  function discardDuplicate() {
    setWarning(null)
    setAmount('')
    setNote('')
    resetDetails()
    setSaved('ไม่ได้บันทึกซ้ำ')
  }

  async function save(allowDuplicate: boolean) {
    if (saving.current) return
    setError(null)
    setSaved(null)
    const cleanAmount = amount.replace(/,/g, '').trim()
    if (storeId === '') return setError('กรุณาเลือกร้าน')
    if (effectiveCategoryId === null) return setError('กรุณาเลือกหมวด')
    if (!AMOUNT_PATTERN.test(cleanAmount) || Number(cleanAmount) <= 0) {
      return setError('กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)')
    }

    const isExpense = kind === 'expense'
    const cleanQuantity = clean(quantity)
    const cleanUnitPrice = clean(unitPrice)
    const cleanCustomers = clean(customerCount)
    if (isExpense && cleanQuantity && (!QUANTITY_PATTERN.test(cleanQuantity) || Number(cleanQuantity) <= 0)) {
      return setError('กรุณากรอกจำนวนให้ถูกต้อง')
    }
    if (isExpense && cleanUnitPrice && (!AMOUNT_PATTERN.test(cleanUnitPrice) || Number(cleanUnitPrice) <= 0)) {
      return setError('กรุณากรอกราคาต่อหน่วยให้ถูกต้อง')
    }
    if (!isExpense && cleanCustomers && !/^\d{1,7}$/.test(cleanCustomers)) {
      return setError('กรุณากรอกจำนวนบิลเป็นจำนวนเต็ม')
    }

    // Only the details that belong to this kind of entry are sent.
    const body = {
      storeId,
      date,
      categoryId: effectiveCategoryId,
      amount: cleanAmount,
      note: note.trim() || null,
      quantity: isExpense && cleanQuantity ? cleanQuantity : null,
      unit: isExpense && cleanQuantity ? unit.trim() || null : null,
      unitPrice: isExpense && cleanUnitPrice ? cleanUnitPrice : null,
      supplier: isExpense ? supplier.trim() || null : null,
      channel: isExpense ? null : channel.trim() || null,
      customerCount: !isExpense && cleanCustomers ? Number(cleanCustomers) : null,
      paymentMethod: paymentMethod || null,
    }
    saving.current = true
    setBusy(true)
    try {
      const { transaction } = initial
        ? await api.put<{ transaction: Transaction }>(`/transactions/${initial.id}`, body)
        : await api.post<{ transaction: Transaction }>('/transactions', { ...body, allowDuplicate })
      setWarning(null)
      if (!initial) {
        setSaved(`บันทึกแล้ว: ${transaction.categoryName} ${formatMoney(transaction.amount)} บาท (${transaction.storeName})`)
        setAmount('')
        setNote('')
        // Unit, channel and payment method are usually the same next time, so they are kept.
        resetDetails()
      }
      onSaved?.(transaction)
    } catch (err) {
      const duplicates = duplicatesOf(err)
      if (duplicates) setWarning({ key: entryKey, duplicates })
      else setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
    } finally {
      saving.current = false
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

      <CategoryPicker categories={kindCategories} value={effectiveCategoryId} onChange={setCategoryId} />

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

      <div className="rounded-xl border border-stone-200">
        <button
          type="button"
          className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-stone-700"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((v) => !v)}
        >
          <span>รายละเอียดเพิ่มเติม (ไม่บังคับ)</span>
          <span className="text-stone-400">{showDetails ? '▲' : '▼'}</span>
        </button>
        {showDetails && (
          <div className="space-y-3 border-t border-stone-200 p-3">
            {kind === 'expense' ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <Label text="จำนวน">
                    <input
                      className="field"
                      inputMode="decimal"
                      value={quantity}
                      onChange={(e) => {
                        setQuantity(e.target.value)
                        updateLineTotal(e.target.value, unitPrice)
                      }}
                    />
                  </Label>
                  <Label text="หน่วย">
                    <input className="field" list="units" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} />
                  </Label>
                  <Label text="ราคา/หน่วย">
                    <input
                      className="field"
                      inputMode="decimal"
                      value={unitPrice}
                      onChange={(e) => {
                        setUnitPrice(e.target.value)
                        updateLineTotal(quantity, e.target.value)
                      }}
                    />
                  </Label>
                </div>
                <p className="-mt-1 text-xs text-stone-500">กรอกจำนวนและราคาต่อหน่วย ระบบจะคำนวณจำนวนเงินให้ (แก้ไขได้ถ้ามีส่วนลด)</p>
                <Label text="ซื้อจาก (ร้าน / ซัพพลายเออร์)">
                  <input className="field" list="suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} maxLength={100} />
                </Label>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Label text="ช่องทางขาย">
                    <input className="field" list="channels" value={channel} onChange={(e) => setChannel(e.target.value)} maxLength={50} />
                  </Label>
                  <Label text="จำนวนบิล / ลูกค้า">
                    <input
                      className="field"
                      inputMode="numeric"
                      value={customerCount}
                      onChange={(e) => setCustomerCount(e.target.value)}
                    />
                  </Label>
                </div>
                <p className="-mt-1 text-xs text-stone-500">
                  {averageTicket !== null ? (
                    <>
                      เฉลี่ยลูกค้าจ่าย <span className="font-semibold text-income">{formatMoney(averageTicket)} บาท</span> ต่อบิล
                    </>
                  ) : (
                    'ใช้คำนวณยอดเฉลี่ยต่อบิลในหน้ารายงาน'
                  )}
                </p>
              </>
            )}
            <Label text={kind === 'expense' ? 'จ่ายด้วย' : 'รับชำระด้วย'}>
              <select className="field" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod | '')}>
                <option value="">ไม่ระบุ</option>
                {Object.entries(paymentMethodLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Label>
            <datalist id="units">
              {merge(suggestions?.units, COMMON_UNITS).map((v) => <option key={v} value={v} />)}
            </datalist>
            <datalist id="suppliers">
              {(suggestions?.suppliers ?? []).map((v) => <option key={v} value={v} />)}
            </datalist>
            <datalist id="channels">
              {merge(suggestions?.channels, COMMON_CHANNELS).map((v) => <option key={v} value={v} />)}
            </datalist>
          </div>
        )}
      </div>

      <Label text="หมายเหตุ (ไม่บังคับ)">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </Label>

      <ErrorText message={error} />
      {shownDuplicates && (
        <DuplicateWarning duplicates={shownDuplicates} busy={busy} onConfirm={() => void save(true)} onCancel={discardDuplicate} />
      )}
      {saved && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-income">
          {saved}
        </p>
      )}

      <Button type="submit" className="w-full py-3 text-lg" disabled={busy || shownDuplicates !== null}>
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
