import type { BreakEvenCostKind } from '../../types/api'
import { Button } from '../../components/ui'
import type { Scenario } from './breakEven'
import { round, type WhatIfValues } from './whatIf'

const UNIT: Record<BreakEvenCostKind, string> = {
  monthly: 'บาท/เดือน',
  daily: 'บาท/วัน (ทุกวัน)',
  perOpenDay: 'บาท/วันที่เปิด',
  percentOfSales: '% ของยอดขาย',
}

function Field({
  label,
  unit,
  value,
  placeholder,
  onChange,
}: {
  label: string
  unit: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="grid grid-cols-[1fr_7rem] items-center gap-x-2 gap-y-0.5">
      <span className="text-sm font-medium text-stone-700">{label}</span>
      <input
        className="field row-span-2 text-right"
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="text-xs text-stone-500">{unit}</span>
    </label>
  )
}

/** Inputs for trying other numbers. Nothing here is saved. */
export function WhatIfForm({
  real,
  values,
  onChange,
  onReset,
  changed,
  recipeCostRate,
}: {
  real: Scenario
  values: WhatIfValues
  onChange: (values: WhatIfValues) => void
  onReset: () => void
  changed: boolean
  /** Average food cost % of recipes with a selling price, if any. */
  recipeCostRate: { rate: number; recipes: number } | null
}) {
  const set = (patch: Partial<WhatIfValues>) => onChange({ ...values, ...patch })
  return (
    <div className="space-y-3">
      <Field
        label="ยอดขายเฉลี่ยต่อวันที่เปิด"
        unit="บาท/วัน"
        value={values.sales}
        placeholder="ใส่ยอดที่คาดไว้"
        onChange={(sales) => set({ sales })}
      />
      <Field
        label="เปิดร้านต่อเดือน"
        unit={`วัน (จาก ${real.daysInMonth} วัน)`}
        value={values.openDays}
        onChange={(openDays) => set({ openDays })}
      />
      <Field
        label="ต้นทุนวัตถุดิบ / ของที่ซื้อ"
        unit="% ของยอดขาย"
        value={values.costRate}
        onChange={(costRate) => set({ costRate })}
      />
      {recipeCostRate && (
        <p className="text-xs text-stone-500">
          ตามสูตรขนม ต้นทุนวัตถุดิบเฉลี่ย {Math.round(recipeCostRate.rate * 100)}% ของราคาขาย ({recipeCostRate.recipes} สูตร
          ไม่ได้ถ่วงตามยอดขาย){' '}
          <button
            type="button"
            className="font-medium text-brand underline"
            onClick={() => set({ costRate: round(recipeCostRate.rate * 100, 1) })}
          >
            ใช้ค่านี้
          </button>
        </p>
      )}
      {real.costs.length > 0 && (
        <div className="space-y-3 border-t border-stone-100 pt-3">
          <p className="text-sm font-semibold text-stone-600">ค่าใช้จ่ายคงที่</p>
          {real.costs.map((c) => (
            <Field
              key={c.id}
              label={c.name}
              unit={UNIT[c.kind]}
              value={values.costs[c.id] ?? ''}
              onChange={(text) => set({ costs: { ...values.costs, [c.id]: text } })}
            />
          ))}
        </div>
      )}
      {changed && (
        <Button type="button" variant="secondary" className="w-full" onClick={onReset}>
          กลับเป็นตัวเลขจริง
        </Button>
      )}
    </div>
  )
}
