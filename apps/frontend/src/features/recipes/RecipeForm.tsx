import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Ingredient, Media, Recipe } from '../../types/api'
import { Button, ErrorText, Label } from '../../components/ui'
import { formatPercent } from '../../utils/format'
import { byId, costPerUnit, formatCost, recipeCost } from './costing'
import { PhotoPicker } from '../media/PhotoPicker'
import { VideoField, type VideoValue } from '../media/VideoField'
import { youtubeId } from '../media/youtube'
import { StepsEditor } from './StepsEditor'
import { newStep, type StepDraft } from './steps'

const QUANTITY = /^\d{1,9}(\.\d{1,3})?$/
const PRICE = /^\d{1,10}(\.\d{1,2})?$/
const clean = (v: string) => v.replace(/,/g, '').trim()

interface Row {
  key: number
  ingredientId: number | ''
  quantity: string
}

interface Props {
  ingredients: Ingredient[]
  initial?: Recipe
  onDone: () => void
  onCancel: () => void
}

let nextKey = 0

export function RecipeForm({ ingredients, initial, onDone, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [yieldQty, setYieldQty] = useState(initial ? String(Number(initial.yieldQty)) : '')
  const [yieldUnit, setYieldUnit] = useState(initial?.yieldUnit ?? 'ชิ้น')
  const [sellingPrice, setSellingPrice] = useState(initial?.sellingPrice ? String(Number(initial.sellingPrice)) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [rows, setRows] = useState<Row[]>(() => {
    const existing = (initial?.items ?? []).map((i) => ({ key: nextKey++, ingredientId: i.ingredientId, quantity: String(Number(i.quantity)) }))
    return existing.length ? existing : [{ key: nextKey++, ingredientId: '', quantity: '' }]
  })
  const [photo, setPhoto] = useState<Media | null>(initial?.photo ?? null)
  const [steps, setSteps] = useState<StepDraft[]>(() => (initial?.steps ?? []).map((st) => newStep(st)))
  const [video, setVideo] = useState<VideoValue>(() =>
    initial?.video?.type === 'youtube'
      ? { mode: 'youtube', url: `https://youtu.be/${initial.video.youtubeId}` }
      : initial?.video
        ? { mode: 'file', media: { id: initial.video.id, url: initial.video.url } }
        : { mode: 'none' },
  )
  // Photos and clips upload while the form is open; saving waits for all of them.
  const [uploads, setUploads] = useState(0)
  const trackUpload = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const map = byId(ingredients)
  const price = clean(sellingPrice)
  const cost = recipeCost(
    {
      yieldQty: clean(yieldQty),
      sellingPrice: PRICE.test(price) && Number(price) > 0 ? price : null,
      items: rows.flatMap((r) => (r.ingredientId === '' ? [] : [{ ingredientId: r.ingredientId, quantity: clean(r.quantity) }])),
    },
    map,
  )

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const used = new Set(rows.map((r) => r.ingredientId))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const y = clean(yieldQty)
    if (!name.trim()) return setError('กรุณากรอกชื่อขนม')
    if (!QUANTITY.test(y) || Number(y) <= 0) return setError('กรุณากรอกจำนวนที่ทำได้ต่อครั้งให้ถูกต้อง')
    if (price && (!PRICE.test(price) || Number(price) <= 0)) return setError('กรุณากรอกราคาขายให้ถูกต้อง')
    const filled = rows.filter((r) => r.ingredientId !== '' || clean(r.quantity))
    for (const r of filled) {
      const q = clean(r.quantity)
      if (r.ingredientId === '') return setError('กรุณาเลือกวัตถุดิบให้ครบทุกแถว')
      if (!QUANTITY.test(q) || Number(q) <= 0) return setError(`กรุณากรอกปริมาณของ "${map.get(r.ingredientId)?.name}" ให้ถูกต้อง`)
    }
    const ingredientIds = new Set(filled.map((r) => r.ingredientId as number))
    const writtenSteps = steps.filter((st) => st.instruction.trim() || st.photo || st.ingredientIds.length)
    const blank = writtenSteps.findIndex((st) => !st.instruction.trim())
    if (blank >= 0) return setError(`กรุณาเขียนวิธีทำขั้นที่ ${steps.indexOf(writtenSteps[blank]!) + 1}`)
    if (video.mode === 'youtube' && !youtubeId(video.url)) return setError('ลิงก์วิดีโอไม่ใช่ลิงก์ YouTube')
    const body = {
      photoId: photo?.id ?? null,
      steps: writtenSteps.map((st) => ({
        instruction: st.instruction.trim(),
        photoId: st.photo?.id ?? null,
        // An ingredient taken out of the recipe drops out of its steps too.
        ingredientIds: st.ingredientIds.filter((id) => ingredientIds.has(id)),
      })),
      youtubeUrl: video.mode === 'youtube' ? video.url.trim() : null,
      videoId: video.mode === 'file' ? (video.media?.id ?? null) : null,
      name: name.trim(),
      yieldQty: y,
      yieldUnit: yieldUnit.trim() || 'ชิ้น',
      sellingPrice: price || null,
      note: note.trim() || null,
      items: filled.map((r) => ({ ingredientId: r.ingredientId, quantity: clean(r.quantity) })),
    }
    setBusy(true)
    try {
      if (initial) await api.put(`/recipes/${initial.id}`, body)
      else await api.post('/recipes', body)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!initial || !window.confirm(`ลบสูตร "${initial.name}" ใช่ไหม?`)) return
    setBusy(true)
    try {
      await api.delete(`/recipes/${initial.id}`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-brand/40 bg-brand-soft/20 p-3">
      <Label text="ชื่อขนม">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="เช่น บราวนี่" />
      </Label>
      <PhotoPicker label="รูปขนม (ไม่บังคับ)" value={photo} onChange={setPhoto} onBusyChange={trackUpload} />
      <div className="grid grid-cols-2 gap-3">
        <Label text="ทำ 1 ครั้งได้">
          <div className="flex gap-1">
            <input className="field min-w-0" inputMode="decimal" placeholder="12" value={yieldQty} onChange={(e) => setYieldQty(e.target.value)} />
            <input className="field w-20 shrink-0" aria-label="หน่วยที่ทำได้" list="yield-units" value={yieldUnit} onChange={(e) => setYieldUnit(e.target.value)} maxLength={20} />
          </div>
        </Label>
        <Label text={`ราคาขาย / ${yieldUnit || 'ชิ้น'} (ไม่บังคับ)`}>
          <input className="field" inputMode="decimal" placeholder="บาท" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} />
        </Label>
      </div>
      <datalist id="yield-units">
        {['ชิ้น', 'ถ้วย', 'กล่อง', 'ปอนด์', 'ถาด', 'ลูก'].map((u) => <option key={u} value={u} />)}
      </datalist>

      <div className="space-y-2">
        <span className="block text-sm font-medium text-stone-600">วัตถุดิบที่ใช้ต่อ 1 ครั้ง</span>
        {ingredients.length === 0 && (
          <p className="text-sm text-stone-500">ยังไม่มีวัตถุดิบ ไปที่แท็บ “วัตถุดิบ” เพื่อเพิ่มราคาวัตถุดิบก่อน</p>
        )}
        {rows.map((r) => {
          const ingredient = r.ingredientId === '' ? undefined : map.get(r.ingredientId)
          const q = Number(clean(r.quantity))
          return (
            <div key={r.key} className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-1.5">
              <select
                className="field min-w-0"
                aria-label="วัตถุดิบ"
                value={r.ingredientId}
                onChange={(e) => update(r.key, { ingredientId: e.target.value ? Number(e.target.value) : '' })}
              >
                <option value="">เลือกวัตถุดิบ</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id} disabled={used.has(i.id) && i.id !== r.ingredientId}>
                    {i.name}
                  </option>
                ))}
              </select>
              <div className="relative">
                <input
                  className="field pr-9"
                  inputMode="decimal"
                  aria-label="ปริมาณ"
                  value={r.quantity}
                  onChange={(e) => update(r.key, { quantity: e.target.value })}
                />
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-stone-500">
                  {ingredient?.unit}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-14 text-right text-sm tabular-nums text-stone-600">
                  {ingredient && q > 0 ? `฿${formatCost(q * costPerUnit(ingredient))}` : ''}
                </span>
                <button
                  type="button"
                  aria-label="ลบแถว"
                  className="rounded-lg px-1.5 py-1 text-stone-400 hover:bg-stone-100"
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [{ key: nextKey++, ingredientId: '', quantity: '' }]))}
                >
                  ✕
                </button>
              </div>
            </div>
          )
        })}
        <Button
          type="button"
          variant="ghost"
          className="w-full py-1.5 text-sm"
          onClick={() => setRows((rs) => [...rs, { key: nextKey++, ingredientId: '', quantity: '' }])}
          disabled={ingredients.length === 0}
        >
          + เพิ่มวัตถุดิบ
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-white p-3 text-sm">
        <dt className="text-stone-500">ต้นทุนต่อครั้ง</dt>
        <dd className="text-right font-medium tabular-nums">฿{formatCost(cost.batchCost)}</dd>
        <dt className="text-stone-500">ต้นทุนต่อ{yieldUnit || 'ชิ้น'}</dt>
        <dd className="text-right font-semibold tabular-nums text-expense">{cost.unitCost === null ? '—' : `฿${formatCost(cost.unitCost)}`}</dd>
        {cost.costRatio !== null && cost.profitPerUnit !== null && (
          <>
            <dt className="text-stone-500">ต้นทุนเป็น % ของราคาขาย</dt>
            <dd className="text-right tabular-nums">{formatPercent(cost.costRatio)}</dd>
            <dt className="text-stone-500">กำไรขั้นต้นต่อ{yieldUnit || 'ชิ้น'}</dt>
            <dd className="text-right font-semibold tabular-nums text-income">฿{formatCost(cost.profitPerUnit)}</dd>
          </>
        )}
      </dl>

      <StepsEditor
        steps={steps}
        onChange={setSteps}
        available={rows.flatMap((r) => (r.ingredientId === '' ? [] : (map.get(r.ingredientId) ?? [])))}
        onBusyChange={trackUpload}
      />
      <VideoField value={video} onChange={setVideo} onBusyChange={trackUpload} />

      <Label text="หมายเหตุ (ไม่บังคับ)">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="เช่น อบ 170° 25 นาที" />
      </Label>
      <ErrorText message={error} />
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={busy || uploads > 0}>
          {busy ? 'กำลังบันทึก…' : uploads > 0 ? 'รออัปโหลด…' : 'บันทึกสูตร'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          ยกเลิก
        </Button>
      </div>
      {initial && (
        <Button type="button" variant="danger" className="w-full" onClick={onDelete} disabled={busy}>
          ลบสูตรนี้
        </Button>
      )}
    </form>
  )
}
