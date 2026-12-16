import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Ingredient, Recipe } from '../../types/api'
import { Button, Card, ErrorText, Loading, PageTitle, Segmented } from '../../components/ui'
import { useAuth } from '../../features/auth/authContext'
import { byId, costPerUnit, costRatioTone, formatCost, piecesPerPack, recipeCost } from '../../features/recipes/costing'
import { IngredientForm } from '../../features/recipes/IngredientForm'
import { RecipeForm } from '../../features/recipes/RecipeForm'
import { ShoppingList } from '../../features/recipes/ShoppingList'
import { RecipeMethod } from '../../features/recipes/RecipeMethod'
import { formatMoney, formatPercent, formatShortDate, dateOfTimestamp } from '../../utils/format'

type Tab = 'recipes' | 'ingredients' | 'shopping'

const toneClass = { good: 'bg-emerald-50 text-income', warn: 'bg-amber-50 text-amber-800', bad: 'bg-red-50 text-expense' }

function RecipeCard({ recipe, ingredients, canEdit, onEdit }: { recipe: Recipe; ingredients: Map<number, Ingredient>; canEdit: boolean; onEdit: () => void }) {
  const [open, setOpen] = useState(false)
  const cost = recipeCost(recipe, ingredients)
  const perPack = piecesPerPack(recipe, ingredients)
  const piecesOf = new Map(perPack.lines.map((l) => [l.ingredient.id, l.pieces]))
  const unit = recipe.yieldUnit
  return (
    <li className="rounded-xl border border-stone-200">
      <button type="button" className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {recipe.photo && <img src={recipe.photo.url} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{recipe.name}</span>
          <span className="block text-xs text-stone-500">
            ทำ 1 ครั้งได้ {Number(recipe.yieldQty).toLocaleString('th-TH')} {unit}
            {recipe.sellingPrice ? ` · ขาย ${formatMoney(recipe.sellingPrice)} บาท` : ''}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">
            {cost.unitCost === null ? '—' : `฿${formatCost(cost.unitCost)}`}
            <span className="text-xs font-normal text-stone-500"> /{unit}</span>
          </span>
          {cost.costRatio !== null && (
            <span className={`mt-0.5 inline-block rounded-md px-1.5 text-xs ${toneClass[costRatioTone(cost.costRatio)]}`}>
              ต้นทุน {formatPercent(cost.costRatio)}
            </span>
          )}
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-stone-200 p-3 text-sm">
          {recipe.photo && <img src={recipe.photo.url} alt={recipe.name} className="aspect-[4/3] w-full rounded-xl object-cover" />}
          {cost.lines.length === 0 ? (
            <p className="text-stone-500">ยังไม่ได้ใส่วัตถุดิบ</p>
          ) : (
            <ul className="space-y-1">
              {[...cost.lines].sort((a, b) => b.cost - a.cost).map((l) => (
                <li key={l.ingredient.id} className="flex justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate">
                      {l.ingredient.name}{' '}
                      <span className="text-stone-500">
                        {l.quantity.toLocaleString('th-TH')} {l.ingredient.unit}
                      </span>
                    </span>
                    <span className="block text-xs text-stone-500">
                      1 แพ็ก ({Number(l.ingredient.packSize).toLocaleString('th-TH')} {l.ingredient.unit}) พอทำ ~
                      {(piecesOf.get(l.ingredient.id) ?? 0).toLocaleString('th-TH')} {unit}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    ฿{formatCost(l.cost)}
                    <span className="ml-1 inline-block w-10 text-right text-xs text-stone-500">
                      {cost.batchCost > 0 ? formatPercent(l.cost / cost.batchCost) : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {perPack.limit && (
            <p className="rounded-lg bg-stone-50 px-2 py-1.5 text-xs text-stone-600">
              ซื้ออย่างละ 1 แพ็ก ทำได้ประมาณ{' '}
              <span className="font-semibold text-stone-900">
                {perPack.limit.pieces.toLocaleString('th-TH')} {unit}
              </span>
              {perPack.lines.length > 1 && ` · ${perPack.limit.ingredient.name}หมดก่อน`}
            </p>
          )}
          <RecipeMethod recipe={recipe} ingredients={ingredients} />
          <dl className="grid grid-cols-2 gap-1 border-t border-stone-100 pt-2">
            <dt className="text-stone-500">ต้นทุนต่อครั้ง</dt>
            <dd className="text-right tabular-nums">฿{formatCost(cost.batchCost)}</dd>
            {cost.profitPerUnit !== null && (
              <>
                <dt className="text-stone-500">กำไรขั้นต้นต่อ{unit}</dt>
                <dd className="text-right font-medium tabular-nums text-income">฿{formatCost(cost.profitPerUnit)}</dd>
              </>
            )}
          </dl>
          {recipe.note && <p className="text-xs text-stone-500">{recipe.note}</p>}
          {canEdit && (
            <Button variant="secondary" className="w-full py-1.5 text-sm" onClick={onEdit}>
              แก้ไขสูตร
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

export function RecipesPage() {
  const { user } = useAuth()
  const canEdit = user?.role === 'admin'
  const [tab, setTab] = useState<Tab>('recipes')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const { data, error, reload } = useApi('recipes', async () => {
    const [{ ingredients }, { recipes }] = await Promise.all([
      api.get<{ ingredients: Ingredient[] }>('/ingredients'),
      api.get<{ recipes: Recipe[] }>('/recipes'),
    ])
    return { ingredients, recipes }
  })

  const switchTab = (t: Tab) => {
    setTab(t)
    setEditing(null)
  }
  const done = () => {
    setEditing(null)
    reload()
  }
  const map = byId(data?.ingredients ?? [])

  return (
    <>
      <PageTitle>สูตรและต้นทุน</PageTitle>
      <Segmented
        value={tab}
        onChange={switchTab}
        options={[
          { value: 'recipes', label: 'สูตรขนม' },
          { value: 'ingredients', label: 'วัตถุดิบ' },
          { value: 'shopping', label: 'ต้องซื้อ' },
        ]}
      />
      <ErrorText message={error} />
      {!data && !error && <Loading />}

      {data && tab === 'recipes' && (
        <Card className="space-y-3">
          <p className="text-sm text-stone-500">
            ต้นทุนตามสูตร คิดจากราคาวัตถุดิบล่าสุด เวลาทำจริงอาจคลาดเคลื่อนไปบ้าง แต่ใช้ตั้งราคาและดูว่าขนมไหนกำไรดีได้
          </p>
          <ul className="space-y-2">
            {data.recipes.map((r) =>
              editing === r.id ? (
                <li key={r.id}>
                  <RecipeForm ingredients={data.ingredients} initial={r} onDone={done} onCancel={() => setEditing(null)} />
                </li>
              ) : (
                <RecipeCard key={r.id} recipe={r} ingredients={map} canEdit={canEdit} onEdit={() => setEditing(r.id)} />
              ),
            )}
            {data.recipes.length === 0 && editing !== 'new' && <li className="text-sm text-stone-500">ยังไม่มีสูตร</li>}
          </ul>
          {canEdit &&
            (editing === 'new' ? (
              <RecipeForm ingredients={data.ingredients} onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <Button variant="secondary" className="w-full" onClick={() => setEditing('new')}>
                + เพิ่มสูตร
              </Button>
            ))}
        </Card>
      )}

      {data && tab === 'shopping' && <ShoppingList recipes={data.recipes} ingredients={data.ingredients} />}

      {data && tab === 'ingredients' && (
        <Card className="space-y-3">
          <p className="text-sm text-stone-500">
            ใส่ราคาตามที่ซื้อจริง เมื่อราคาเปลี่ยนให้แก้ที่นี่ที่เดียว ต้นทุนของทุกสูตรจะคำนวณใหม่ให้ ใส่รูป ยี่ห้อ และร้านไว้ คนไปซื้อจะได้ซื้อถูกของ
          </p>
          <ul className="space-y-2">
            {data.ingredients.map((i) =>
              editing === i.id ? (
                <li key={i.id}>
                  <IngredientForm initial={i} onDone={done} onCancel={() => setEditing(null)} />
                </li>
              ) : (
                <li key={i.id}>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setEditing(i.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-200 px-3 py-2 text-left disabled:cursor-default"
                  >
                    {i.photo ? (
                      <img src={i.photo.url} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="size-12 shrink-0 rounded-lg bg-stone-100" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {i.name}
                        {i.brand && <span className="font-normal text-stone-500"> · {i.brand}</span>}
                      </span>
                      <span className="block truncate text-xs text-stone-500">
                        {Number(i.packSize).toLocaleString('th-TH')} {i.unit} ราคา {formatMoney(i.packPrice)} บาท
                        {i.shop ? ` · ${i.shop}` : ''} · อัปเดต {formatShortDate(dateOfTimestamp(i.updatedAt))}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      ฿{formatCost(costPerUnit(i))}
                      <span className="block text-xs text-stone-500">ต่อ {i.unit}</span>
                    </span>
                  </button>
                </li>
              ),
            )}
            {data.ingredients.length === 0 && editing !== 'new' && <li className="text-sm text-stone-500">ยังไม่มีวัตถุดิบ</li>}
          </ul>
          {canEdit &&
            (editing === 'new' ? (
              <IngredientForm onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <Button variant="secondary" className="w-full" onClick={() => setEditing('new')}>
                + เพิ่มวัตถุดิบ
              </Button>
            ))}
        </Card>
      )}
    </>
  )
}
