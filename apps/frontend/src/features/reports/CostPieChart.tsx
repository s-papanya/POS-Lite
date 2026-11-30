import { useState } from 'react'
import type { CategoryReport } from '../../types/api'
import { formatMoney } from '../../utils/format'

type Row = CategoryReport['categories'][number]

// Categorical hues in fixed order (validated for colour-vision deficiency on adjacent pairs);
// the folded "other" slice is neutral grey so it never reads as a category of its own.
const SLICE_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#6a4ce2']
const OTHER_COLOR = '#a8a29e'
const MAX_SLICES = 6

interface Slice {
  key: string
  name: string
  value: number
  color: string
}

function toSlices(rows: Row[]): Slice[] {
  const sorted = rows.map((r) => ({ id: r.categoryId, name: r.name, value: Number(r.total) })).filter((r) => r.value > 0)
  const head = sorted.length > MAX_SLICES ? sorted.slice(0, MAX_SLICES - 1) : sorted
  const slices: Slice[] = head.map((r, i) => ({ key: String(r.id), name: r.name, value: r.value, color: SLICE_COLORS[i] }))
  if (sorted.length > MAX_SLICES) {
    const rest = sorted.slice(MAX_SLICES - 1)
    slices.push({
      key: 'other',
      name: `อื่นๆ (${rest.length} หมวด)`,
      value: rest.reduce((sum, r) => sum + r.value, 0),
      color: OTHER_COLOR,
    })
  }
  return slices
}

const SIZE = 200
const R = 92
const INNER = 58

function point(angle: number, radius: number) {
  return [SIZE / 2 + radius * Math.sin(angle), SIZE / 2 - radius * Math.cos(angle)]
}

/** Donut segment between two angles (radians, clockwise from 12 o'clock). */
function arcPath(start: number, end: number) {
  // A single full slice cannot be drawn as one arc; stop just short of a full turn.
  const e = end - start >= Math.PI * 2 ? start + Math.PI * 2 - 0.0001 : end
  const large = e - start > Math.PI ? 1 : 0
  const [x1, y1] = point(start, R)
  const [x2, y2] = point(e, R)
  const [x3, y3] = point(e, INNER)
  const [x4, y4] = point(start, INNER)
  return `M${x1} ${y1}A${R} ${R} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${INNER} ${INNER} 0 ${large} 0 ${x4} ${y4}Z`
}

const pct = (value: number, total: number) => (total > 0 ? (value / total) * 100 : 0)

/**
 * Cost split by top-level category as a donut, with a legend that carries each name, amount and
 * share (so colour is never the only way to tell slices apart). Hover or tap a slice or legend
 * row to show it in the centre.
 */
export function CostPieChart({ rows }: { rows: Row[] }) {
  const [active, setActive] = useState<string | null>(null)
  const slices = toSlices(rows)
  const total = slices.reduce((sum, s) => sum + s.value, 0)
  if (total === 0) return <p className="py-2 text-sm text-stone-500">ไม่มีข้อมูลต้นทุน</p>

  const arcs = slices.map((s, i) => {
    const before = slices.slice(0, i).reduce((sum, x) => sum + x.value, 0)
    const start = (before / total) * Math.PI * 2
    const end = ((before + s.value) / total) * Math.PI * 2
    return { ...s, d: arcPath(start, end) }
  })
  const focus = slices.find((s) => s.key === active)

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="size-52 shrink-0"
        role="img"
        aria-label={`สัดส่วนต้นทุน: ${slices.map((s) => `${s.name} ${pct(s.value, total).toFixed(0)}%`).join(', ')}`}
        onMouseLeave={() => setActive(null)}
      >
        {arcs.map((a) => (
          <path
            key={a.key}
            d={a.d}
            fill={a.color}
            stroke="#fff"
            strokeWidth={2}
            strokeLinejoin="round"
            opacity={active && active !== a.key ? 0.35 : 1}
            className="cursor-pointer transition-opacity"
            onMouseEnter={() => setActive(a.key)}
            onClick={() => setActive(active === a.key ? null : a.key)}
          >
            <title>{`${a.name}: ${formatMoney(a.value)} บาท (${pct(a.value, total).toFixed(1)}%)`}</title>
          </path>
        ))}
        <text x={SIZE / 2} y={SIZE / 2 - 8} textAnchor="middle" className="fill-stone-500 text-[11px]">
          {focus ? (focus.name.length > 14 ? `${focus.name.slice(0, 13)}…` : focus.name) : 'ต้นทุนรวม'}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 12} textAnchor="middle" className="fill-stone-900 text-[17px] font-bold">
          {formatMoney(Math.round(focus ? focus.value : total))}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 28} textAnchor="middle" className="fill-stone-500 text-[11px]">
          {focus ? `${pct(focus.value, total).toFixed(1)}%` : 'บาท'}
        </text>
      </svg>

      <ul className="w-full space-y-1.5 text-sm">
        {slices.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left ${active === s.key ? 'bg-stone-100' : ''}`}
              onMouseEnter={() => setActive(s.key)}
              onMouseLeave={() => setActive(null)}
              onClick={() => setActive(active === s.key ? null : s.key)}
            >
              <span className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="shrink-0 tabular-nums text-stone-700">{formatMoney(s.value)}</span>
              <span className="w-12 shrink-0 text-right tabular-nums text-stone-500">{pct(s.value, total).toFixed(0)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
