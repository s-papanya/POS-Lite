import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'
import type { Ingredient, Media } from '../../types/api'
import { Button, ErrorText, Label } from '../../components/ui'
import { PhotoPicker } from '../media/PhotoPicker'
import { costPerUnit, formatCost } from './costing'

const QUANTITY = /^\d{1,9}(\.\d{1,3})?$/
const PRICE = /^\d{1,10}(\.\d{1,2})?$/
// Small units, so recipes need no conversion (a 1-litre bottle of milk is 1000 มล.).
const RECIPE_UNITS = ['กรัม', 'มล.', 'ฟอง', 'ชิ้น', 'ใบ', 'ช้อนชา', 'ช้อนโต๊ะ']

const clean = (v: string) => v.replace(/,/g, '').trim()

interface Props {
  initial?: Ingredient
  onDone: (ingredient?: Ingredient) => void
  onCancel: () => void
}

export function IngredientForm({ initial, onDone, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [packSize, setPackSize] = useState(initial ? String(Number(initial.packSize)) : '')
  const [unit, setUnit] = useState(initial?.unit ?? 'กรัม')
  const [packPrice, setPackPrice] = useState(initial ? String(Number(initial.packPrice)) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [shop, setShop] = useState(initial?.shop ?? '')
  const [photo, setPhoto] = useState<Media | null>(initial?.photo ?? null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const size = clean(packSize)
  const price = clean(packPrice)
  const valid = QUANTITY.test(size) && Number(size) > 0 && PRICE.test(price)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('กรุณากรอกชื่อวัตถุดิบ')
    if (!unit.trim()) return setError('กรุณากรอกหน่วย')
    if (!valid) return setError('กรุณากรอกขนาดและราคาที่ซื้อให้ถูกต้อง')
    const body = {
      name: name.trim(),
      unit: unit.trim(),
      packSize: size,
      packPrice: price,
      note: note.trim() || null,
      brand: brand.trim() || null,
      shop: shop.trim() || null,
      photoId: photo?.id ?? null,
    }
    setBusy(true)
    try {
      const { ingredient } = initial
        ? await api.put<{ ingredient: Ingredient }>(`/ingredients/${initial.id}`, body)
        : await api.post<{ ingredient: Ingredient }>('/ingredients', body)
      onDone(ingredient)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!initial || !window.confirm(`ลบวัตถุดิบ "${initial.name}" ใช่ไหม?`)) return
    setBusy(true)
    try {
      await api.delete(`/ingredients/${initial.id}`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-brand/40 bg-brand-soft/20 p-3">
      <Label text="ชื่อวัตถุดิบ">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="เช่น แป้งเค้ก" />
      </Label>
      <div>
        <span className="mb-1 block text-sm font-medium text-stone-600">ซื้อมาครั้งละ</span>
        <div className="grid grid-cols-[1fr_6rem_1fr] items-center gap-2">
          <input className="field" inputMode="decimal" aria-label="ขนาดที่ซื้อ" placeholder="1000" value={packSize} onChange={(e) => setPackSize(e.target.value)} />
          <input className="field" aria-label="หน่วย" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} />
          <div className="flex items-center gap-1">
            <input className="field" inputMode="decimal" aria-label="ราคาที่ซื้อ" placeholder="ราคา" value={packPrice} onChange={(e) => setPackPrice(e.target.value)} />
            <span className="text-sm text-stone-500">บาท</span>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="เลือกหน่วย">
          {RECIPE_UNITS.map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={() => setUnit(u)}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                unit === u ? 'border-brand bg-brand text-white' : 'border-stone-300 bg-white text-stone-600'
              }`}
            >
              {u === 'มล.' ? 'มล. (มิลลิลิตร)' : u}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">
          {valid
            ? `= ${formatCost(costPerUnit({ packSize: size, packPrice: price }))} บาท ต่อ 1 ${unit || 'หน่วย'} · ในสูตรให้ใส่ปริมาณเป็น “${unit || 'หน่วย'}”`
            : 'เช่น แป้ง 1 กก. ใส่ 1000 กรัม ราคา 45 บาท · นม 1 ลิตร ใส่ 1000 มล. ราคา 52 บาท · ไข่ 1 แผง ใส่ 30 ฟอง ราคา 120 บาท'}
        </p>
      </div>
      <PhotoPicker label="รูปสินค้าที่ซื้อ (ไม่บังคับ)" value={photo} onChange={setPhoto} onBusyChange={setUploading} />
      <div className="grid grid-cols-2 gap-2">
        <Label text="ยี่ห้อ">
          <input className="field" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={100} placeholder="เช่น บัวแดง" />
        </Label>
        <Label text="ซื้อที่ร้าน">
          <input className="field" value={shop} onChange={(e) => setShop(e.target.value)} maxLength={100} placeholder="เช่น แม็คโคร" />
        </Label>
      </div>
      <Label text="หมายเหตุ (ไม่บังคับ)">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="เช่น เลือกถุงสีแดง ไม่ใช่สีน้ำเงิน" />
      </Label>
      <ErrorText message={error} />
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={busy || uploading}>
          {busy ? 'กำลังบันทึก…' : uploading ? 'รออัปโหลดรูป…' : 'บันทึก'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          ยกเลิก
        </Button>
      </div>
      {initial && (
        initial.recipeCount > 0 ? (
          <p className="text-xs text-stone-500">ใช้อยู่ใน {initial.recipeCount} สูตร จึงลบไม่ได้ (เอาออกจากสูตรก่อน)</p>
        ) : (
          <Button type="button" variant="danger" className="w-full" onClick={onDelete} disabled={busy}>
            ลบวัตถุดิบนี้
          </Button>
        )
      )}
    </form>
  )
}
