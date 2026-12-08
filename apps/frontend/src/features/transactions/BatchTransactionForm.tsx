import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { api } from '../../services/api'
import type { Category, Kind, Transaction } from '../../types/api'
import { Button, ErrorText, Label, Segmented } from '../../components/ui'
import { formatMoney, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'
import { DuplicateWarning } from './DuplicateWarning'
import { duplicatesOf, repeatedRows } from './duplicates'

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/
const MAX_ROWS = 50
const START_ROWS = 3

interface Row {
  key: number
  categoryId: number | null
  amount: string
  note: string
}

const clean = (v: string) => v.replace(/,/g, '').trim()
const satang = (v: string) => Math.round(Number(clean(v)) * 100)

// Row keys only need to be unique on this page, so a module counter is enough.
let lastKey = 0
const newRow = (): Row => ({ key: ++lastKey, categoryId: null, amount: '', note: '' })
const startRows = () => Array.from({ length: START_ROWS }, newRow)

/**
 * Several entries of one kind for one store and date, one row each (category, amount, note),
 * saved together. A new empty row appears as soon as the last one gets an amount; empty rows are ignored.
 */
export function BatchTransactionForm({ categories }: { categories: Category[] }) {
  const { activeStores, selectedStoreId } = useStores()
  // Batches are usually purchases (ingredients, gas, ...), so expenses come first.
  const [kind, setKind] = useState<Kind>('expense')
  const [storeId, setStoreId] = useState<number | ''>(
    selectedStoreId ?? (activeStores.length === 1 ? activeStores[0].id : ''),
  )
  const [date, setDate] = useState(todayISO())
  const [rows, setRows] = useState<Row[]>(startRows)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Blocks a second tap before the button re-renders as disabled.
  const saving = useRef(false)
  // The "possible duplicate" warning belongs to what was submitted; changing any row hides it.
  const [warning, setWarning] = useState<{ key: string; duplicates: Transaction[] } | null>(null)

  const kindCategories = categories.filter((c) => c.kind === kind && c.isActive)
  const topLevel = kindCategories.filter((c) => c.parentId === null)
  const validIds = new Set(kindCategories.map((c) => c.id))
  // A row without its own choice uses the row above's category (or the first one), so a run of
  // "วัตถุดิบ" purchases needs the category picked only once.
  const effectiveIds: (number | null)[] = []
  rows.forEach((row, i) => {
    const own = row.categoryId !== null && validIds.has(row.categoryId) ? row.categoryId : null
    effectiveIds.push(own ?? (i > 0 ? effectiveIds[i - 1] : (topLevel[0]?.id ?? null)))
  })

  const filled = rows.map((row, i) => ({ row, categoryId: effectiveIds[i], index: i })).filter(({ row }) => clean(row.amount))
  const repeats = repeatedRows(
    rows.map((row, i) => ({ categoryId: effectiveIds[i], amount: clean(row.amount) })),
    categories,
  )
  const entryKey = JSON.stringify([kind, storeId, date, filled.map(({ row, categoryId }) => [categoryId, clean(row.amount), row.note.trim()])])
  const shownDuplicates = warning?.key === entryKey ? warning.duplicates : null
  const totalSatang = filled.reduce((sum, { row }) => sum + (AMOUNT_PATTERN.test(clean(row.amount)) ? satang(row.amount) : 0), 0)

  function updateRow(key: number, change: Partial<Row>) {
    setSaved(null)
    setRows((current) => {
      const next = current.map((r) => (r.key === key ? { ...r, ...change } : r))
      const last = next[next.length - 1]
      if (clean(last.amount) && next.length < MAX_ROWS) next.push(newRow())
      return next
    })
  }

  function removeRow(key: number) {
    setRows((current) => (current.length > 1 ? current.filter((r) => r.key !== key) : [newRow()]))
  }

  function changeKind(next: Kind) {
    setKind(next)
    // Categories belong to one kind, so earlier choices no longer apply.
    setRows((current) => current.map((r) => ({ ...r, categoryId: null })))
  }

  /** Enter in an amount jumps to the next row's amount, so a list can be typed without touching the screen. */
  function onAmountKeyDown(e: KeyboardEvent<HTMLInputElement>, index: number) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const next = e.currentTarget.form?.querySelector<HTMLInputElement>(`[data-amount-row="${index + 1}"]`)
    next?.focus()
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save(false)
  }

  async function save(allowDuplicate: boolean) {
    if (saving.current) return
    setError(null)
    setSaved(null)
    if (storeId === '') return setError('กรุณาเลือกร้าน')
    if (filled.length === 0) return setError('กรุณากรอกจำนวนเงินอย่างน้อย 1 รายการ')
    for (const { row, categoryId, index } of filled) {
      if (!AMOUNT_PATTERN.test(clean(row.amount)) || Number(clean(row.amount)) <= 0) {
        return setError(`แถวที่ ${index + 1}: กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)`)
      }
      if (categoryId === null) return setError(`แถวที่ ${index + 1}: กรุณาเลือกหมวด`)
    }

    saving.current = true
    setBusy(true)
    try {
      const { transactions } = await api.post<{ transactions: Transaction[] }>('/transactions/batch', {
        storeId,
        date,
        allowDuplicate,
        items: filled.map(({ row, categoryId }) => ({
          categoryId,
          amount: clean(row.amount),
          note: row.note.trim() || null,
        })),
      })
      setSaved(`บันทึกแล้ว ${transactions.length} รายการ รวม ${formatMoney(totalSatang / 100)} บาท (${transactions[0]?.storeName ?? ''})`)
      setRows(startRows())
      setWarning(null)
    } catch (err) {
      const duplicates = duplicatesOf(err)
      if (duplicates) setWarning({ key: entryKey, duplicates })
      else setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Segmented
        value={kind}
        onChange={changeKind}
        options={[
          { value: 'expense', label: 'รายจ่าย / ต้นทุน', activeClass: 'bg-expense text-white shadow-sm' },
          { value: 'income', label: 'รายรับ', activeClass: 'bg-income text-white shadow-sm' },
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
            {activeStores.map((s) => (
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

      <div className="space-y-2">
        <p className="text-sm font-medium text-stone-600">รายการ (ร้านและวันที่เดียวกัน)</p>
        {rows.map((row, i) => (
          <div key={row.key} className="rounded-xl border border-stone-200 p-2">
            <div className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-center text-xs text-stone-400">{i + 1}</span>
              <select
                aria-label={`หมวด แถวที่ ${i + 1}`}
                className="field min-w-0 flex-1"
                value={effectiveIds[i] ?? ''}
                onChange={(e) => updateRow(row.key, { categoryId: e.target.value ? Number(e.target.value) : null })}
              >
                {topLevel.map((parent) => {
                  const children = kindCategories.filter((c) => c.parentId === parent.id)
                  return children.length === 0 ? (
                    <option key={parent.id} value={parent.id}>
                      {parent.name}
                    </option>
                  ) : (
                    <optgroup key={parent.id} label={parent.name}>
                      <option value={parent.id}>{parent.name}</option>
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {parent.name} › {c.name}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
              </select>
              <input
                aria-label={`จำนวนเงิน แถวที่ ${i + 1}`}
                data-amount-row={i}
                className="field w-28 shrink-0 text-right font-semibold"
                inputMode="decimal"
                enterKeyHint="next"
                placeholder="0"
                value={row.amount}
                onChange={(e) => updateRow(row.key, { amount: e.target.value })}
                onKeyDown={(e) => onAmountKeyDown(e, i)}
              />
              <button
                type="button"
                aria-label={`ลบแถวที่ ${i + 1}`}
                className="shrink-0 rounded-lg px-2 py-1 text-stone-400 hover:bg-stone-100 hover:text-expense"
                onClick={() => removeRow(row.key)}
              >
                ✕
              </button>
            </div>
            <input
              aria-label={`หมายเหตุ แถวที่ ${i + 1}`}
              className="field mt-2 ml-7 w-[calc(100%-1.75rem)] py-1.5 text-sm"
              placeholder="หมายเหตุ (ไม่บังคับ) เช่น หมู 2 กก."
              value={row.note}
              maxLength={500}
              onChange={(e) => updateRow(row.key, { note: e.target.value })}
            />
            {repeats[i] !== null && clean(row.amount) && (
              <p className="mt-1 ml-7 text-xs text-amber-700">⚠️ หมวดและจำนวนเงินเหมือนแถวที่ {repeats[i]} — ซ้ำหรือเปล่า?</p>
            )}
          </div>
        ))}
        {rows.length < MAX_ROWS && (
          <Button type="button" variant="ghost" className="w-full" onClick={() => setRows((r) => [...r, newRow()])}>
            + เพิ่มแถว
          </Button>
        )}
        <p className="text-xs text-stone-500">
          แถวใหม่ใช้หมวดเดียวกับแถวบน เปลี่ยนได้ · แถวที่ไม่กรอกจำนวนเงินจะไม่ถูกบันทึก
        </p>
      </div>

      <ErrorText message={error} />
      {shownDuplicates && (
        <DuplicateWarning
          duplicates={shownDuplicates}
          busy={busy}
          cancelLabel="กลับไปแก้"
          onConfirm={() => void save(true)}
          onCancel={() => setWarning(null)}
        />
      )}
      {saved && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-income">
          {saved}
        </p>
      )}

      <Button type="submit" className="w-full py-3 text-lg" disabled={busy || filled.length === 0 || shownDuplicates !== null}>
        {busy
          ? 'กำลังบันทึก…'
          : filled.length === 0
            ? 'บันทึก'
            : `บันทึก ${filled.length} รายการ · ${formatMoney(totalSatang / 100)} บาท`}
      </Button>
    </form>
  )
}
