import { percentChange } from '../../utils/format'

/**
 * "▲ 8%" / "▼ 12%" compared with a previous period. `upIsGood` decides the color: more income or
 * profit is good, more cost is bad. The arrow and words carry the meaning, not only the color.
 */
export function ChangeBadge({
  current,
  previous,
  upIsGood = true,
  onDark = false,
}: {
  current: number
  previous: number
  upIsGood?: boolean
  onDark?: boolean
}) {
  const pct = percentChange(current, previous)
  const base = 'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium'

  if (pct === null) {
    return <span className={`${base} ${onDark ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'}`}>{current === 0 ? 'เท่าเดิม' : 'ใหม่'}</span>
  }
  if (Math.abs(pct) < 0.5) {
    return <span className={`${base} ${onDark ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'}`}>เท่าเดิม</span>
  }

  const up = pct > 0
  const good = up === upIsGood
  const text = `${up ? '▲' : '▼'} ${Math.abs(pct) >= 100 ? Math.round(Math.abs(pct)) : Math.abs(pct).toFixed(0)}%`
  const tone = onDark ? 'bg-white/20 text-white' : good ? 'bg-emerald-50 text-income' : 'bg-red-50 text-expense'
  return (
    <span className={`${base} ${tone}`} aria-label={`${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(pct).toFixed(0)}% จากช่วงก่อน`}>
      {text}
    </span>
  )
}
