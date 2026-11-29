import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Category, FixedCost, Period } from '../../types/api'
import { Button, ErrorText, Label, Segmented } from '../../components/ui'
import { todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'

interface Props {
  categories: Category[]
  initial?: FixedCost
  onDone: () => void
  onCancel: () => void
}

export function FixedCostForm({ categories, initial, onDone, onCancel }: Props) {
  const { stores, selectedStoreId } = useStores()
  const expenseCategories = categories.filter((c) => c.kind === 'expense' && (c.isActive || c.id === initial?.categoryId))
  const wageCategory = expenseCategories.find((c) => c.name === 'ค่าแรง') ?? expenseCategories[0]

  const [storeId, setStoreId] = useState<number | ''>(initial?.storeId ?? selectedStoreId ?? '')
  const [categoryId, setCategoryId] = useState<number | ''>(initial?.categoryId ?? wageCategory?.id ?? '')
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial ? String(Number(initial.amount)) : '')
  const [period, setPeriod] = useState<Period>(initial?.period ?? 'daily')
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO())
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const cleanAmount = amount.replace(/,/g, '').trim()
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(cleanAmount) || Number(cleanAmount) <= 0) {
      return setError('กรุณากรอกจำนวนเงินให้ถูกต้อง')
    }
    const body = {
      storeId,
      categoryId,
      name: name.trim(),
      amount: cleanAmount,
      period,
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
      <div className="grid grid-cols-2 gap-3">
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
        <Label text="หมวด">
          <select className="field" value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')} required>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Label>
      </div>
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'daily', label: 'จ่ายต่อวัน' },
          { value: 'monthly', label: 'จ่ายต่อเดือน' },
        ]}
      />
      <Label text={period === 'daily' ? 'จำนวนเงินต่อวัน (บาท)' : 'จำนวนเงินต่อเดือน (บาท)'}>
        <input className="field text-right text-lg" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </Label>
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
