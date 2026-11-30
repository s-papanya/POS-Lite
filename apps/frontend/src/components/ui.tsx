import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { addMonths, formatMonth } from '../utils/format'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white p-4 shadow-sm ${className}`}>{children}</section>
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-white text-stone-800 border border-stone-300 hover:bg-stone-50',
  danger: 'bg-white text-expense border border-red-200 hover:bg-red-50',
  ghost: 'text-brand hover:bg-brand-soft/60',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-medium transition disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-stone-600">{text}</span>
      {children}
    </label>
  )
}

export function ErrorText({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-expense">
      {message}
    </p>
  )
}

export function Loading() {
  return <p className="py-8 text-center text-stone-500">กำลังโหลด…</p>
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h1 className="text-xl font-semibold">{children}</h1>
      {action}
    </div>
  )
}

/** Segmented switch for two or more options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string; activeClass?: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-stone-200 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg py-2 text-sm font-medium transition ${
            value === o.value ? (o.activeClass ?? 'bg-white text-stone-900 shadow-sm') : 'text-stone-600'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Arrow({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** "< label >" stepper used for days and months. */
export function Stepper({
  label,
  onPrev,
  onNext,
  nextDisabled,
  children,
}: {
  label: string
  onPrev: () => void
  onNext: () => void
  nextDisabled?: boolean
  children?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-white p-1.5 shadow-sm">
      <button type="button" onClick={onPrev} aria-label="ก่อนหน้า" className="rounded-xl p-2 text-stone-600 hover:bg-stone-100">
        <Arrow dir="left" />
      </button>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2 text-center font-medium">
        {children ?? label}
      </div>
      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        aria-label="ถัดไป"
        className="rounded-xl p-2 text-stone-600 hover:bg-stone-100 disabled:opacity-30"
      >
        <Arrow dir="right" />
      </button>
    </div>
  )
}

export function MonthStepper({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <Stepper label={formatMonth(month)} onPrev={() => onChange(addMonths(month, -1))} onNext={() => onChange(addMonths(month, 1))} />
  )
}
