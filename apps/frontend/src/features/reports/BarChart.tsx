import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { formatCompact, formatMoney } from '../../utils/format'

export interface BarDatum {
  key: string
  /** Short axis label, e.g. "13" or "พ.ย." */
  label: string
  /** Tooltip heading, e.g. "ศ. 13 พ.ย. 2569" */
  title: string
  value: number
  /** Extra tooltip lines, e.g. รายรับ / ต้นทุน. */
  details?: { label: string; value: string }[]
  /** Drawn lighter, e.g. a month that is not over yet. */
  muted?: boolean
  note?: string
}

interface Props {
  data: BarDatum[]
  /** Accessible summary of the chart. */
  ariaLabel: string
  height?: number
}

const AXIS_WIDTH = 40
const TOP = 10
const BOTTOM = 22
const BAR_MAX = 24
const GAP = 2
const RADIUS = 4

const NICE_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/** Round a value up to a clean axis number (1, 1.5, 2, 3, 4, 5, 6, 8 … × 10^n). */
function niceCeil(value: number): number {
  if (value <= 0) return 0
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  const f = value / exp
  return NICE_STEPS.find((n) => f <= n + 1e-9)! * exp
}

/**
 * Column with a 4px rounded data end and a square end at the zero baseline.
 * Positive values grow up from the baseline, negative ones down.
 */
function barPath(x: number, w: number, base: number, end: number): string {
  const h = Math.abs(end - base)
  const r = Math.min(RADIUS, w / 2, h)
  if (end < base) {
    // grows upward: rounded top
    return `M${x},${base}V${end + r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end + r}V${base}Z`
  }
  // grows downward: rounded bottom
  return `M${x},${base}V${end - r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end - r}V${base}Z`
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

/**
 * Profit/loss columns around a zero baseline: profit in the income color above, loss in the
 * expense color below (position and color both carry the sign). Tap, hover or use the arrow
 * keys to read a bar; every value is also available in the table view next to the chart.
 */
export function BarChart({ data, ariaLabel, height = 180 }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const layout = useMemo(() => {
    const maxV = Math.max(0, ...data.map((d) => d.value))
    const minV = Math.min(0, ...data.map((d) => d.value))
    const top = niceCeil(maxV)
    const bottom = -niceCeil(-minV)
    const span = top - bottom || 1
    const plotH = height - TOP - BOTTOM
    const y = (v: number) => TOP + ((top - v) / span) * plotH
    // Gridlines at the nice top, the zero line, and the nice bottom (plus a midpoint if one-sided).
    const ticks = Array.from(new Set([top, bottom, 0, ...(bottom === 0 ? [top / 2] : []), ...(top === 0 ? [bottom / 2] : [])]))
    return { y, ticks }
  }, [data, height])

  const plotW = Math.max(0, width - AXIS_WIDTH)
  const band = data.length ? plotW / data.length : 0
  const barW = Math.max(2, Math.min(BAR_MAX, band - GAP))
  // Show only as many x labels as fit (about one per 26px).
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 26))))
  const base = layout.y(0)

  function onKeyDown(e: KeyboardEvent) {
    if (!data.length) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const step = e.key === 'ArrowRight' ? 1 : -1
      setActive((i) => (i === null ? (step > 0 ? 0 : data.length - 1) : Math.min(data.length - 1, Math.max(0, i + step))))
    } else if (e.key === 'Escape') {
      setActive(null)
    }
  }

  const activeDatum = active !== null ? data[active] : null
  const tooltipLeft = active !== null ? AXIS_WIDTH + band * active + band / 2 : 0

  return (
    <div ref={ref} className="relative select-none" onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          className="block outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded"
        >
          {layout.ticks.map((t) => (
            <g key={t}>
              <line
                x1={AXIS_WIDTH}
                x2={width}
                y1={layout.y(t)}
                y2={layout.y(t)}
                stroke={t === 0 ? '#a8a29e' : '#e7e5e4'}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text x={AXIS_WIDTH - 6} y={layout.y(t)} dy="0.32em" textAnchor="end" className="fill-stone-500 text-[10px] tabular-nums">
                {formatCompact(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const x = AXIS_WIDTH + band * i + (band - barW) / 2
            const end = layout.y(d.value)
            const dimmed = active !== null && active !== i
            return (
              <g key={d.key}>
                {d.value !== 0 && (
                  <path
                    d={barPath(x, barW, base, end)}
                    fill={d.value >= 0 ? 'var(--color-income)' : 'var(--color-expense)'}
                    opacity={(d.muted ? 0.45 : 1) * (dimmed ? 0.35 : 1)}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={AXIS_WIDTH + band * i + band / 2} y={height - 6} textAnchor="middle" className="fill-stone-500 text-[10px]">
                    {d.label}
                  </text>
                )}
                {/* Hit target: the whole column, much larger than the bar. */}
                <rect
                  x={AXIS_WIDTH + band * i}
                  y={0}
                  width={band}
                  height={height}
                  fill="transparent"
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={() => setActive(i)}
                />
              </g>
            )
          })}
        </svg>
      )}

      {activeDatum && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 w-max max-w-[14rem] rounded-xl bg-stone-900 px-3 py-2 text-xs text-white shadow-lg"
          style={{
            left: Math.min(Math.max(tooltipLeft, 70), Math.max(70, width - 70)),
            transform: 'translate(-50%, calc(-100% - 6px))',
          }}
        >
          <p className="text-stone-300">{activeDatum.title}</p>
          <p className="text-base font-semibold">
            {activeDatum.value >= 0 ? 'กำไร ' : 'ขาดทุน '}
            {formatMoney(Math.abs(activeDatum.value))}
          </p>
          {activeDatum.details?.map((row) => (
            <p key={row.label} className="text-stone-300">
              {row.label} {row.value}
            </p>
          ))}
          {activeDatum.note && <p className="text-stone-400">{activeDatum.note}</p>}
        </div>
      )}
    </div>
  )
}
