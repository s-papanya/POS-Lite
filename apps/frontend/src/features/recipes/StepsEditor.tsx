import type { Ingredient } from '../../types/api'
import { Button } from '../../components/ui'
import { StepMediaPicker } from './StepMediaPicker'
import { newStep, type StepDraft } from './steps'

interface Props {
  steps: StepDraft[]
  onChange: (steps: StepDraft[]) => void
  /** The recipe's ingredients right now; a step can only use these. */
  available: Ingredient[]
  onBusyChange: (busy: boolean) => void
}

/** "How to make it": numbered steps, each with text, an optional photo or short clip and the ingredients it uses. */
export function StepsEditor({ steps, onChange, available, onBusyChange }: Props) {
  const update = (key: number, patch: Partial<StepDraft>) => onChange(steps.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  const move = (index: number, by: number) => {
    const next = [...steps]
    const [step] = next.splice(index, 1)
    next.splice(index + by, 0, step!)
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-stone-600">ขั้นตอนการทำ (ไม่บังคับ)</span>
      <ol className="space-y-2">
        {steps.map((s, index) => (
          <li key={s.key} className="space-y-2 rounded-xl border border-stone-200 bg-white p-2.5" aria-label={`ขั้นที่ ${index + 1}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">ขั้นที่ {index + 1}</span>
              <span className="flex gap-0.5 text-stone-500">
                <button type="button" aria-label="เลื่อนขึ้น" className="rounded-lg px-2 py-0.5 hover:bg-stone-100 disabled:opacity-30" disabled={index === 0} onClick={() => move(index, -1)}>
                  ↑
                </button>
                <button type="button" aria-label="เลื่อนลง" className="rounded-lg px-2 py-0.5 hover:bg-stone-100 disabled:opacity-30" disabled={index === steps.length - 1} onClick={() => move(index, 1)}>
                  ↓
                </button>
                <button type="button" aria-label="ลบขั้นตอน" className="rounded-lg px-2 py-0.5 hover:bg-stone-100" onClick={() => onChange(steps.filter((x) => x.key !== s.key))}>
                  ✕
                </button>
              </span>
            </div>
            <textarea
              className="field min-h-20"
              aria-label={`วิธีทำขั้นที่ ${index + 1}`}
              placeholder="เช่น ร่อนแป้งกับผงฟูให้เข้ากัน"
              maxLength={1000}
              value={s.instruction}
              onChange={(e) => update(s.key, { instruction: e.target.value })}
            />
            {available.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`วัตถุดิบที่ใช้ในขั้นที่ ${index + 1}`}>
                {available.map((i) => {
                  const on = s.ingredientIds.includes(i.id)
                  return (
                    <button
                      key={i.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => update(s.key, { ingredientIds: on ? s.ingredientIds.filter((x) => x !== i.id) : [...s.ingredientIds, i.id] })}
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${on ? 'border-brand bg-brand text-white' : 'border-stone-300 bg-white text-stone-600'}`}
                    >
                      {i.name}
                    </button>
                  )
                })}
              </div>
            )}
            <StepMediaPicker step={index + 1} value={s.media} onChange={(media) => update(s.key, { media })} onBusyChange={onBusyChange} />
          </li>
        ))}
      </ol>
      <Button type="button" variant="ghost" className="w-full py-1.5 text-sm" onClick={() => onChange([...steps, newStep()])}>
        + เพิ่มขั้นตอน
      </Button>
    </div>
  )
}
