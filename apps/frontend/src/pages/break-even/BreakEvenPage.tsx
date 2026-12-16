import { useMemo, useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { BreakEvenData, Ingredient, Recipe } from '../../types/api'
import { Card, ErrorText, Loading, PageTitle, Segmented } from '../../components/ui'
import { useStores } from '../../features/stores/storesContext'
import {
  MIN_SALES_DAYS,
  VERDICT_LABEL,
  computeBreakEven,
  explain,
  scenarioFromData,
  type Verdict,
} from '../../features/breakEven/breakEven'
import { WhatIfForm } from '../../features/breakEven/WhatIfForm'
import { applyWhatIf, valuesFromScenario, type WhatIfValues } from '../../features/breakEven/whatIf'
import { byId, recipeCost } from '../../features/recipes/costing'
import { formatDate, formatMoney, formatMonth } from '../../utils/format'

type Days = '30' | '90' | '180'

const TONE: Record<Verdict, string> = {
  good: 'bg-income',
  close: 'bg-amber-600',
  loss: 'bg-expense',
  unknown: 'bg-stone-600',
}

const baht = (v: number | null) => (v === null ? '–' : formatMoney(Math.round(v)))

/** Average food cost % over recipes that have a selling price (a hint for the what-if). */
async function loadRecipeCostRate() {
  try {
    const [{ ingredients }, { recipes }] = await Promise.all([
      api.get<{ ingredients: Ingredient[] }>('/ingredients'),
      api.get<{ recipes: Recipe[] }>('/recipes'),
    ])
    const map = byId(ingredients)
    const ratios = recipes.map((r) => recipeCost(r, map).costRatio).filter((r): r is number => r !== null)
    return ratios.length ? { rate: ratios.reduce((a, b) => a + b, 0) / ratios.length, recipes: ratios.length } : null
  } catch {
    return null // only a hint; the page works without it
  }
}

export function BreakEvenPage() {
  const { selectedStoreId, activeStores } = useStores()
  const [picked, setPicked] = useState<number | null>(null)
  const [days, setDays] = useState<Days>('90')

  // The question is per store: with "all stores" in the header, pick one here.
  const storeId = selectedStoreId ?? picked ?? activeStores[0]?.id ?? null
  const key = storeId === null ? null : `break-even:${storeId}:${days}`
  const { data, error, loading } = useApi(key, async () => {
    const [breakEven, recipeCostRate] = await Promise.all([
      api.get<BreakEvenData>('/break-even', { storeId: storeId!, days }),
      loadRecipeCostRate(),
    ])
    return { breakEven, recipeCostRate }
  })

  // What-if values belong to one store and window; they are dropped (not saved) when either changes.
  const [whatIf, setWhatIf] = useState<{ key: string; values: WhatIfValues } | null>(null)
  const real = useMemo(() => (data ? scenarioFromData(data.breakEven) : null), [data])
  const values = whatIf && whatIf.key === key ? whatIf.values : real ? valuesFromScenario(real) : null
  const changed = whatIf !== null && whatIf.key === key
  const scenario = real && values ? (changed ? applyWhatIf(real, values) : real) : null
  const result = scenario ? computeBreakEven(scenario) : null
  const text = scenario && result ? explain(scenario, result) : null

  return (
    <>
      <PageTitle>จุดคุ้มทุน</PageTitle>
      <p className="text-sm text-stone-600">ร้านนี้ควรเปิดต่อไหม และต้องขายวันละเท่าไหร่จึงจะไม่ขาดทุน</p>

      {selectedStoreId === undefined && activeStores.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกร้าน">
          {activeStores.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === storeId}
              onClick={() => setPicked(s.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                s.id === storeId ? 'bg-brand text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <div>
        <p className="mb-1 text-xs text-stone-500">คิดจากยอดขายและต้นทุนย้อนหลัง</p>
        <Segmented
          value={days}
          onChange={setDays}
          options={[
            { value: '30', label: '30 วัน' },
            { value: '90', label: '90 วัน' },
            { value: '180', label: '180 วัน' },
          ]}
        />
      </div>

      {storeId === null && <p className="text-stone-600">ยังไม่มีร้าน เพิ่มร้านได้ที่ ตั้งค่า → ร้านค้า</p>}
      <ErrorText message={error} />
      {loading && <Loading />}

      {data && scenario && result && text && (
        <>
          <section className={`rounded-2xl p-4 text-white shadow-sm ${TONE[result.verdict]}`} aria-label="สรุป">
            <p className="text-sm opacity-90">
              {data.breakEven.store.name}
              {changed && ' · ตัวเลขที่ลองเปลี่ยน'}
            </p>
            <p className="text-4xl font-bold">{VERDICT_LABEL[result.verdict]}</p>
            <p className="mt-1 font-medium leading-snug">{text.headline}</p>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Stat label="ต้องขายต่อวัน" value={baht(result.breakEvenDaily)} note="จุดคุ้มทุน" />
            <Stat
              label="ขายได้เฉลี่ยต่อวัน"
              value={baht(scenario.averageDailySales)}
              note={changed ? 'ตามที่ลองใส่' : `จาก ${data.breakEven.window.salesDays} วันที่มียอดขาย`}
            />
            <Stat label="ต้องขายต่อเดือน" value={baht(result.breakEvenMonthly)} note={`เปิด ${scenario.openDays} วัน`} />
            <Stat
              label="ส่วนเผื่อก่อนขาดทุน"
              value={result.marginOfSafety === null ? '–' : `${Math.round(result.marginOfSafety * 100)}%`}
              note="ยอดตกได้อีกเท่านี้"
              unit=""
            />
          </div>

          {result.breakEvenDaily !== null && result.breakEvenDaily > 0 && scenario.averageDailySales !== null && (
            <SalesBar sales={scenario.averageDailySales} target={result.breakEvenDaily} />
          )}

          <Card>
            <h2 className="mb-2 font-semibold">เพราะอะไร</h2>
            <List items={text.reasons} />
            {text.advice.length > 0 && (
              <>
                <h2 className="mt-4 mb-2 font-semibold">ทำอย่างไรให้ดีขึ้น</h2>
                <List items={text.advice} />
              </>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold">ลองเปลี่ยนตัวเลข</h2>
            <p className="mb-3 text-xs text-stone-500">ไม่บันทึก ใช้ลองคิดเท่านั้น เช่น ถ้าค่าเช่าขึ้น หรือเปิดร้านน้อยวันลง</p>
            <WhatIfForm
              real={real!}
              values={values!}
              changed={changed}
              recipeCostRate={data.recipeCostRate}
              onChange={(v) => setWhatIf({ key: key!, values: v })}
              onReset={() => setWhatIf(null)}
            />
          </Card>

          <DataNote data={data.breakEven} />
        </>
      )}
    </>
  )
}

function Stat({ label, value, note, unit = 'บาท' }: { label: string; value: string; note: string; unit?: string }) {
  return (
    <section className="rounded-2xl bg-white p-3 shadow-sm">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="text-xl font-semibold">
        {value}
        {unit && value !== '–' && <span className="ml-1 text-sm font-normal text-stone-500">{unit}</span>}
      </p>
      <p className="text-xs text-stone-400">{note}</p>
    </section>
  )
}

/** Average sales against the break-even line. */
function SalesBar({ sales, target }: { sales: number; target: number }) {
  const max = Math.max(sales, target) * 1.15
  const over = sales >= target
  return (
    <Card>
      <p className="mb-2 text-sm text-stone-600">ยอดขายเฉลี่ยเทียบจุดคุ้มทุน</p>
      <div className="relative h-4 rounded-full bg-stone-100" role="img" aria-label={`ขาย ${baht(sales)} จากที่ต้องการ ${baht(target)} บาทต่อวัน`}>
        <div className={`h-4 rounded-full ${over ? 'bg-income' : 'bg-expense'}`} style={{ width: `${(sales / max) * 100}%` }} />
        <div className="absolute -top-1 h-6 w-0.5 bg-stone-800" style={{ left: `${(target / max) * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-stone-500">
        <span>ขายได้ {baht(sales)}</span>
        <span>จุดคุ้มทุน {baht(target)}</span>
      </div>
    </Card>
  )
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 text-sm text-stone-700">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden className="text-stone-400">•</span>
          {item}
        </li>
      ))}
    </ul>
  )
}

function DataNote({ data }: { data: BreakEvenData }) {
  const w = data.window
  return (
    <div className="space-y-1 px-1 text-xs text-stone-500">
      <p>
        ข้อมูลจริง {formatDate(w.from)} – {formatDate(w.to)}: มียอดขาย {w.salesDays} วัน รายรับ {formatMoney(w.income)} บาท
        รายจ่ายที่บันทึก {formatMoney(w.expense)} บาท
      </p>
      <p>
        วันเปิดร้าน{formatMonth(data.month.month)} {data.month.openDays} วัน ตามวันเปิดของร้าน
        {data.month.closedDays > 0 && ` (หักวันหยุดพิเศษ ${data.month.closedDays} วัน)`}
      </p>
      <p>ค่าใช้จ่ายคงที่ใช้รายการที่ยังใช้อยู่วันนี้ ค่าใช้จ่ายแบบ % ของยอดขาย (เช่น GP) นับเป็นต้นทุนที่เพิ่มตามยอดขาย</p>
      {w.salesDays < MIN_SALES_DAYS && (
        <p className="rounded-lg bg-amber-50 p-2 text-amber-800">
          มียอดขายแค่ {w.salesDays} วัน ยังน้อยเกินไปที่จะตัดสิน ใส่ยอดขายที่คาดไว้ในช่อง "ยอดขายเฉลี่ยต่อวันที่เปิด" เพื่อลองคิด
        </p>
      )}
    </div>
  )
}
