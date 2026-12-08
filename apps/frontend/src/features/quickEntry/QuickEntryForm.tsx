import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { QuickEntryItem, QuickPreview, QuickPreviewItem, Transaction } from '../../types/api'
import { Button, ErrorText, Label } from '../../components/ui'
import { formatMoney, todayISO } from '../../utils/format'
import { useStores } from '../stores/storesContext'
import { DuplicateWarning } from '../transactions/DuplicateWarning'
import { duplicatesOf } from '../transactions/duplicates'

const EXAMPLE = 'เช่น ซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท แก๊ส 400'

function quantityText(item: { quantity: string | null; unit: string | null }) {
  return item.quantity ? `${Number(item.quantity).toLocaleString('th-TH')}${item.unit ? ` ${item.unit}` : ''}` : ''
}

function PreviewRow({ item }: { item: QuickPreviewItem }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="font-medium">
          {item.name || <span className="text-stone-400">(ไม่มีชื่อ)</span>}
          {item.quantity && <span className="ml-1 text-sm font-normal text-stone-500">{quantityText(item)}</span>}
        </p>
        {item.ready ? (
          <p className="text-xs text-income">✓ {item.categoryName}</p>
        ) : (
          <p className="text-xs text-amber-700">
            ⏳ รอผู้ดูแลตรวจ{item.amount === null ? ' · ไม่พบราคา' : item.categoryId === null ? ' · ไม่รู้หมวด' : ''}
          </p>
        )}
      </div>
      <span className={`shrink-0 font-semibold ${item.kind === 'income' ? 'text-income' : 'text-expense'}`}>
        {item.amount ? formatMoney(item.amount) : '—'}
      </span>
    </li>
  )
}

/**
 * Type (or dictate) what was bought or sold in one message. Recognised items are recorded at once;
 * the rest wait for an admin to choose a category in "รอตรวจ".
 */
export function QuickEntryForm() {
  const { activeStores, selectedStoreId } = useStores()
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState<QuickPreview | null>(null)
  // null = follow what the message says (or the header selection).
  const [storeChoice, setStoreChoice] = useState<number | null>(null)
  const [dateChoice, setDateChoice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Blocks a second tap before the button re-renders as disabled.
  const saving = useRef(false)
  // The "possible duplicate" warning belongs to what was submitted; editing the message hides it.
  const [warning, setWarning] = useState<{ key: string; duplicates: Transaction[] } | null>(null)

  // Re-read the message shortly after the user stops typing.
  useEffect(() => {
    const text = message.trim()
    if (!text) return
    let cancelled = false
    const timer = setTimeout(() => {
      api.post<QuickPreview>('/quick-entries/preview', { message: text, today: todayISO() }).then(
        (p) => !cancelled && setPreview(p),
        () => {},
      )
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [message])

  const shownPreview = message.trim() ? preview : null
  const fallbackStore = selectedStoreId ?? (activeStores.length === 1 ? activeStores[0].id : null)
  const storeId = storeChoice ?? shownPreview?.storeId ?? fallbackStore
  const date = dateChoice ?? shownPreview?.date ?? todayISO()
  const items = shownPreview?.items ?? []
  const readyTotal = items.filter((i) => i.ready && i.kind === 'expense').reduce((sum, i) => sum + Number(i.amount), 0)
  const waiting = items.filter((i) => !i.ready).length

  const entryKey = [message.trim(), storeId, date].join('|')
  const shownDuplicates = warning?.key === entryKey ? warning.duplicates : null

  function clearMessage() {
    setMessage('')
    setPreview(null)
    setStoreChoice(null)
    setDateChoice(null)
    setWarning(null)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save(false)
  }

  async function save(allowDuplicate: boolean) {
    if (saving.current) return
    setError(null)
    setResult(null)
    if (!message.trim()) return setError('กรุณาพิมพ์รายการ')
    if (!storeId) return setError('กรุณาเลือกร้าน')
    saving.current = true
    setBusy(true)
    try {
      const saved = await api.post<{ items: QuickEntryItem[]; recorded: number; pending: number }>('/quick-entries', {
        message: message.trim(),
        storeId,
        date,
        allowDuplicate,
      })
      const parts = []
      if (saved.recorded) parts.push(`บันทึกแล้ว ${saved.recorded} รายการ`)
      if (saved.pending) parts.push(`รอผู้ดูแลตรวจ ${saved.pending} รายการ`)
      setResult(parts.join(' · '))
      clearMessage()
    } catch (err) {
      // The message is kept, so it can be changed or saved anyway.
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
      <Label text="พิมพ์สิ่งที่ซื้อหรือขายวันนี้">
        <textarea
          value={message}
          onChange={(e) => {
            setMessage(e.target.value)
            setResult(null)
          }}
          rows={4}
          placeholder={EXAMPLE}
          className="field"
        />
      </Label>
      <p className="-mt-2 text-xs text-stone-500">
        พิมพ์ทีละหลายอย่างได้ เช่น ชื่อของ จำนวน แล้วตามด้วยราคา · กดไมค์บนแป้นพิมพ์เพื่อพูดแทนพิมพ์ได้
      </p>

      <div className="grid grid-cols-2 gap-3">
        {activeStores.length > 1 && (
          <Label text="ร้าน">
            <select
              value={storeId ?? ''}
              onChange={(e) => setStoreChoice(e.target.value ? Number(e.target.value) : null)}
              className="field"
            >
              <option value="">เลือกร้าน</option>
              {activeStores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Label>
        )}
        <Label text="วันที่">
          <input
            type="date"
            value={date}
            max={todayISO()}
            onChange={(e) => e.target.value && setDateChoice(e.target.value)}
            className="field"
          />
        </Label>
      </div>

      {items.length > 0 && (
        <div className="rounded-xl bg-stone-50 px-3 py-1">
          <ul className="divide-y divide-stone-200">
            {items.map((item, i) => (
              <PreviewRow key={i} item={item} />
            ))}
          </ul>
          <p className="border-t border-stone-200 py-2 text-sm text-stone-600">
            {readyTotal > 0 && <>รายจ่ายที่จะบันทึกทันที {formatMoney(readyTotal)} บาท</>}
            {readyTotal > 0 && waiting > 0 && ' · '}
            {waiting > 0 && <>รอตรวจ {waiting} รายการ</>}
          </p>
        </div>
      )}

      <ErrorText message={error} />
      {shownDuplicates && (
        <DuplicateWarning
          duplicates={shownDuplicates}
          busy={busy}
          onConfirm={() => void save(true)}
          onCancel={() => {
            clearMessage()
            setResult('ไม่ได้บันทึกซ้ำ')
          }}
        />
      )}
      {result && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-dark">{result}</p>}
      <Button type="submit" disabled={busy || !message.trim() || shownDuplicates !== null} className="w-full">
        {busy ? 'กำลังบันทึก…' : 'บันทึก'}
      </Button>
    </form>
  )
}
