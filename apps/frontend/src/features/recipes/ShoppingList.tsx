import { useEffect, useState } from 'react'
import type { Ingredient, Recipe } from '../../types/api'
import { Button, Card } from '../../components/ui'
import { formatMoney } from '../../utils/format'
import { byId } from './costing'
import { shoppingList, type BakePlan } from './shopping'

const PLAN_KEY = 'pos-lite:shopping-plan'
const BOUGHT_KEY = 'pos-lite:shopping-bought'

/** State kept on this phone, so the list survives closing the app while shopping. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue] as const
}

const number = (n: number) => n.toLocaleString('th-TH', { maximumFractionDigits: 2 })

function Thumb({ ingredient }: { ingredient: Ingredient }) {
  if (!ingredient.photo) {
    return <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[10px] text-stone-400">ไม่มีรูป</span>
  }
  return (
    <a href={ingredient.photo.url} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`ดูรูป ${ingredient.name}`}>
      <img src={ingredient.photo.url} alt={ingredient.name} loading="lazy" className="size-14 rounded-lg object-cover" />
    </a>
  )
}

/** Pick what to bake, then see what to buy, shop by shop, with photos to show at the shop. */
export function ShoppingList({ recipes, ingredients }: { recipes: Recipe[]; ingredients: Ingredient[] }) {
  const [plan, setPlan] = useStored<BakePlan>(PLAN_KEY, {})
  const [bought, setBought] = useStored<number[]>(BOUGHT_KEY, [])
  const list = shoppingList(plan, recipes, byId(ingredients))

  const setBatches = (id: number, batches: number) => setPlan((p) => ({ ...p, [id]: Math.max(0, Math.min(99, batches)) }))
  const toggle = (id: number) => setBought((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]))
  const reset = () => {
    setPlan({})
    setBought([])
  }

  return (
    <>
      <Card className="space-y-2">
        <h2 className="font-medium">จะทำอะไรบ้าง</h2>
        {recipes.length === 0 && <p className="text-sm text-stone-500">ยังไม่มีสูตร เพิ่มสูตรในแท็บ “สูตรขนม” ก่อน</p>}
        <ul className="divide-y divide-stone-100">
          {recipes.map((r) => {
            const batches = plan[r.id] ?? 0
            return (
              <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0">
                  <span className="block truncate">{r.name}</span>
                  <span className="block text-xs text-stone-500">
                    {batches > 0 ? `ได้ ${number(batches * Number(r.yieldQty))} ${r.yieldUnit}` : `ครั้งละ ${number(Number(r.yieldQty))} ${r.yieldUnit}`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1" role="group" aria-label={`จำนวนครั้งที่ทำ ${r.name}`}>
                  <button type="button" aria-label="ลด" className="size-8 rounded-lg border border-stone-300 text-lg leading-none disabled:opacity-30" disabled={batches === 0} onClick={() => setBatches(r.id, batches - 1)}>
                    −
                  </button>
                  <span className="w-12 text-center text-sm tabular-nums">{batches} ครั้ง</span>
                  <button type="button" aria-label="เพิ่ม" className="size-8 rounded-lg border border-stone-300 text-lg leading-none" onClick={() => setBatches(r.id, batches + 1)}>
                    +
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      </Card>

      {list.groups.length > 0 && (
        <Card className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">ต้องซื้อ</h2>
            <span className="text-sm text-stone-500">
              ประมาณ <span className="font-semibold text-stone-900 tabular-nums">฿{formatMoney(list.total)}</span>
            </span>
          </div>
          {list.capacity && (
            <div className="rounded-xl bg-brand-soft/30 px-3 py-2 text-sm">
              <p className="text-stone-600">ของที่ซื้อพอทำได้ประมาณ</p>
              <ul>
                {list.capacity.recipes.map(({ recipe, plannedPieces, possiblePieces }) => (
                  <li key={recipe.id}>
                    {recipe.name}{' '}
                    <span className="font-semibold tabular-nums">
                      {number(possiblePieces)} {recipe.yieldUnit}
                    </span>
                    <span className="text-xs text-stone-500"> (ตั้งใจทำ {number(plannedPieces)})</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-stone-500">{list.capacity.limit.name}หมดก่อน · ของอื่นจะเหลือ</p>
            </div>
          )}
          {list.groups.map((g) => (
            <section key={g.shop ?? ''} className="space-y-2">
              <h3 className="flex justify-between border-b border-stone-200 pb-1 text-sm font-medium text-stone-600">
                <span>{g.shop ?? 'ไม่ได้ระบุร้าน'}</span>
                <span className="tabular-nums">฿{formatMoney(g.total)}</span>
              </h3>
              <ul className="space-y-2">
                {g.lines.map(({ ingredient: i, needed, packs, cost, leftover }) => {
                  const done = bought.includes(i.id)
                  return (
                    <li key={i.id} className={`flex items-center gap-3 ${done ? 'opacity-50' : ''}`}>
                      <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={done} onChange={() => toggle(i.id)} aria-label={`ซื้อ ${i.name} แล้ว`} />
                      <Thumb ingredient={i} />
                      <span className="min-w-0 flex-1">
                        <span className={`block font-medium ${done ? 'line-through' : ''}`}>
                          {i.name}
                          {i.brand && <span className="font-normal text-stone-500"> · {i.brand}</span>}
                        </span>
                        <span className="block text-sm">
                          ซื้อ {packs} × {number(Number(i.packSize))} {i.unit}
                        </span>
                        <span className="block text-xs text-stone-500">
                          ใช้ {number(needed)} {i.unit}
                          {leftover > 1e-9 ? ` · เหลือ ${number(leftover)} ${i.unit}` : ''}
                          {i.note ? ` · ${i.note}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums">฿{formatMoney(cost)}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          <p className="text-xs text-stone-500">ราคาตามที่บันทึกในแท็บ “วัตถุดิบ” ยังไม่ได้หักของที่มีเหลืออยู่ที่ร้าน</p>
          <Button variant="secondary" className="w-full" onClick={reset}>
            เริ่มรายการใหม่
          </Button>
        </Card>
      )}
    </>
  )
}
