import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, FixedCost, Period } from '../../types/api'
import { Button, ErrorText, Label, Segmented } from '../../components/ui'
import { formatMoney, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'
import { CategoryPicker } from '../categories/CategoryPicker'

interface Props {
  categories: Category[]
  initial?: FixedCost
  onDone: () => void
  onCancel: () => void
}

const MONEY = /^\d{1,10}(\.\d{1,2})?$/
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/

export function FixedCostForm({ categories, initial, onDone, onCancel }: Props) {
  const { stores, selectedStoreId } = useStores()
  const initialCategory = categories.find((c) => c.id === initial?.categoryId)
  const expenseCategories = categories.filter(
    (c) =>
      c.kind === 'expense' &&
      (c.isActive || c.id === initialCategory?.id || c.id === initialCategory?.parentId),
  )
  const wageCategory = expenseCategories.find((c) => c.name === 'ค่าแรง' && c.parentId === null) ?? expenseCategories[0]

  const [storeId, setStoreId] = useState<number | ''>(initial?.storeId ?? selectedStoreId ?? '')
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? wageCategory?.id ?? null)
  const [name, setName] = useState(initial?.name ?? '')
  const [period, setPeriod] = useState<Period>(initial?.period ?? 'daily')
  const [amount, setAmount] = useState(initial?.amount ? String(Number(initial.amount)) : '')
  const [rate, setRate] = useState(initial?.rate ? String(Number(initial.rate)) : '')
  // Staff are usually not paid on days off, so new daily costs only count on open days.
  const [openDaysOnly, setOpenDaysOnly] = useState(initial ? initial.openDaysOnly : true)
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO())
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const isPercent = period === 'percent_of_sales'
  const ratePreview = PERCENT.test(rate.trim()) ? formatMoney((3000 * Number(rate)) / 100) : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const cleanAmount = amount.replace(/,/g, '').trim()
    const cleanRate = rate.replace('%', '').trim()
    if (isPercent) {
      if (!PERCENT.test(cleanRate) || Number(cleanRate) <= 0 || Number(cleanRate) > 100) {
        return setError('กรุณากรอกเปอร์เซ็นต์ระหว่าง 0 ถึง 100')
      }
    } else if (!MONEY.test(cleanAmount) || Number(cleanAmount) <= 0) {
      return setError('กรุณากรอกจำนวนเงินให้ถูกต้อง')
    }
    if (categoryId === null) return setError('กรุณาเลือกหมวด')

    const body = {
      storeId,
      categoryId,
      name: name.trim(),
      period,
      ...(isPercent ? { rate: cleanRate } : { amount: cleanAmount }),
      ...(period === 'daily' ? { openDaysOnly } : {}),
      startDate,
      endDate: endDate || null,
    }
    setBusy(true)
    setError(null)
    try {
      if (initial) await api.put(`/fixed-costs/${initial.id}`, body)
      else await api.post('/fixed-costs', body)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!initial || !window.confirm('ลบค่าใช้จ่ายประจำนี้? รายงานย้อนหลังจะไม่นับรายการนี้อีก (ถ้าแค่เลิกจ่าย ให้ใส่ "วันสิ้นสุด" แทน)')) return
    setBusy(true)
    try {
      await api.delete(`/fixed-costs/${initial.id}`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
      <Label text="ชื่อ เช่น ค่าแรงลูกจ้าง, ค่าเช่าร้าน">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
      </Label>
      <Label text="ร้าน">
        <select className="field" value={storeId} onChange={(e) => setStoreId(e.target.value ? Number(e.target.value) : '')} required>
          <option value="">เลือกร้าน</option>
          {stores
            .filter((s) => s.isActive || s.id === initial?.storeId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </Label>
      <CategoryPicker categories={expenseCategories} value={categoryId} onChange={setCategoryId} />

      <div>
        <p className="mb-1 text-sm font-medium text-stone-600">คิดค่าใช้จ่ายแบบ</p>
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'daily', label: 'ต่อวัน' },
            { value: 'monthly', label: 'ต่อเดือน' },
            { value: 'percent_of_sales', label: '% ยอดขาย' },
          ]}
        />
      </div>

      {isPercent ? (
        <>
          <Label text="เปอร์เซ็นต์ของยอดขายในวันนั้น (%)">
            <input className="field text-right text-lg" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="10" required />
          </Label>
          <p className="text-xs text-stone-500">
            {ratePreview ? `ตัวอย่าง: ขายได้ 3,000 บาท → จ่าย ${ratePreview} บาท · ` : ''}วันที่ไม่มียอดขาย ไม่ต้องจ่าย
          </p>
        </>
      ) : (
        <Label text={period === 'daily' ? 'จำนวนเงินต่อวัน (บาท)' : 'จำนวนเงินต่อเดือน (บาท)'}>
          <input className="field text-right text-lg" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Label>
      )}
      {period === 'daily' && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-brand" checked={openDaysOnly} onChange={(e) => setOpenDaysOnly(e.target.checked)} />
          <span>
            นับเฉพาะวันที่เปิดร้าน
            <span className="block text-xs text-stone-500">วันที่ไม่มีการบันทึกรายรับ ถือว่าเป็นวันหยุดและไม่หักค่าใช้จ่ายนี้</span>
          </span>
        </label>
      )}
      {period === 'monthly' && (
        <p className="text-xs text-stone-500">ระบบจะหารด้วยจำนวนวันของเดือนนั้น แล้วหักเป็นต้นทุนทุกวัน</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Label text="เริ่มนับวันที่">
          <input className="field" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </Label>
        <Label text="วันสิ้นสุด (ถ้ามี)">
          <input className="field" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
        </Label>
      </div>
      <ErrorText message={error} />
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={busy}>
          บันทึก
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          ยกเลิก
        </Button>
      </div>
      {initial && (
        <Button type="button" variant="danger" className="w-full" onClick={onDelete} disabled={busy}>
          ลบ
        </Button>
      )}
    </form>
  )
}
