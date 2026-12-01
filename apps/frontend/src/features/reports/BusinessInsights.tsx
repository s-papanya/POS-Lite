import { Card } from '../../components/ui'
import { formatMoney } from '../../utils/format'
import type { Analysis, Share, Tone } from './analysis'

const toneStyle: Record<Tone, { box: string; icon: string; label: string }> = {
  good: { box: 'border-emerald-200 bg-emerald-50/60', icon: '✓', label: 'ดี' },
  warn: { box: 'border-amber-200 bg-amber-50/60', icon: '!', label: 'ควรระวัง' },
  bad: { box: 'border-red-200 bg-red-50/60', icon: '✕', label: 'ต้องแก้ไข' },
  info: { box: 'border-stone-200 bg-stone-50', icon: 'i', label: 'ข้อมูล' },
}

const toneText: Record<Tone, string> = {
  good: 'text-income',
  warn: 'text-amber-700',
  bad: 'text-expense',
  info: 'text-stone-900',
}

function ShareList({ title, items }: { title: string; items: Share[] }) {
  const total = items.reduce((s, i) => s + i.value, 0)
  if (items.length === 0 || total === 0) return null
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5">
        {items.slice(0, 6).map((i) => (
          <li key={i.name}>
            <div className="flex justify-between gap-2 text-xs">
              <span className="truncate">{i.name}</span>
              <span className="shrink-0 tabular-nums text-stone-600">
                {formatMoney(Math.round(i.value))} ({Math.round((i.value / total) * 100)}%)
              </span>
            </div>
            <div className="mt-0.5 h-1.5 rounded bg-stone-100" aria-hidden>
              <div className="h-1.5 rounded bg-brand" style={{ width: `${Math.max((i.value / total) * 100, 1)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BusinessInsights({ analysis }: { analysis: Analysis }) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-semibold">วิเคราะห์ธุรกิจ</h2>
        <p className="text-xs text-stone-500">คำแนะนำอัตโนมัติจากหลักการตลาดและการบริหาร อ้างอิงข้อมูลที่บันทึกในช่วงนี้</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {analysis.kpis.map((k) => (
          <div key={k.label} className="rounded-xl bg-stone-50 p-2.5">
            <p className="text-xs text-stone-500">{k.label}</p>
            <p className={`text-lg font-semibold tabular-nums ${toneText[k.tone ?? 'info']}`}>{k.value}</p>
            {k.hint && <p className="text-[11px] leading-tight text-stone-500">{k.hint}</p>}
          </div>
        ))}
      </div>

      {analysis.insights.length === 0 ? (
        <p className="text-sm text-stone-500">ยังมีข้อมูลไม่พอสำหรับการวิเคราะห์</p>
      ) : (
        <ul className="space-y-2.5">
          {analysis.insights.map((i) => {
            const style = toneStyle[i.tone]
            return (
              <li key={i.principle + i.title} className={`rounded-xl border p-3 ${style.box}`}>
                <p className="text-[11px] font-medium text-stone-500">
                  <span aria-label={style.label} className={`mr-1 inline-flex size-4 items-center justify-center rounded-full bg-white text-[10px] font-bold ${toneText[i.tone]}`}>
                    {style.icon}
                  </span>
                  {i.principle}
                </p>
                <p className="mt-1 font-semibold">{i.title}</p>
                <p className="mt-0.5 text-sm text-stone-700">{i.detail}</p>
                {i.actions && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-stone-700">
                    {i.actions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <ShareList title="ยอดขายตามช่องทาง" items={analysis.channels} />
      <ShareList title="ซื้อจากซัพพลายเออร์" items={analysis.suppliers} />

      <p className="text-[11px] text-stone-400">
        หมายเหตุ: ถือว่ารายจ่ายที่บันทึกเป็นต้นทุนผันแปร และค่าใช้จ่ายประจำรายวัน/รายเดือนเป็นต้นทุนคงที่ ผลลัพธ์เป็นค่าประมาณเพื่อช่วยตัดสินใจ
      </p>
    </Card>
  )
}
