import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Ingredient, Recipe } from '../../types/api'
import { Button } from '../../components/ui'
import { StepIngredients, StepMediaView } from './StepMediaView'

interface Props {
  recipe: Recipe
  ingredients: Map<number, Ingredient>
  /** Index of the step to open at. */
  start: number
  onClose: () => void
}

/**
 * Cook along: one step at a time over the whole screen, its clip looping (or its photo) on top and the
 * text and ingredients below. Swipe or ก่อนหน้า / ถัดไป to move; the screen is kept on while open.
 */
export function StepViewer({ recipe, ingredients, start, onClose }: Props) {
  const [index, setIndex] = useState(start)
  const touchX = useRef<number | null>(null)
  const steps = recipe.steps
  const step = steps[index]!
  const last = index === steps.length - 1
  const go = (by: number) => setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + by)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Hands are busy while baking: keep the phone from dimming (where the browser allows it).
    let lock: { release: () => Promise<void> } | undefined
    navigator.wakeLock?.request('screen').then((l) => (lock = l), () => undefined)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      void lock?.release().catch(() => undefined)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once; go() only uses setIndex
  }, [onClose])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`ทำตามสูตร ${recipe.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-white"
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const from = touchX.current
        const to = e.changedTouches[0]?.clientX
        touchX.current = null
        if (from === null || to === undefined || Math.abs(to - from) < 60) return
        go(to < from ? 1 : -1)
      }}
    >
      <div className="flex items-center gap-2 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{recipe.name}</p>
          <p className="text-sm text-stone-500">
            ขั้นที่ {index + 1} จาก {steps.length}
          </p>
        </div>
        <button type="button" aria-label="ปิด" className="rounded-full px-3 py-1.5 text-xl text-stone-500 hover:bg-stone-100" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="flex gap-1 px-4 py-2" aria-hidden>
        {steps.map((_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-brand' : 'bg-stone-200'}`} />
        ))}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4" aria-live="polite">
        {step.media && (
          // key: a new element per step, so the next clip starts from its beginning.
          <StepMediaView key={index} media={step.media} label={`ขั้นที่ ${index + 1}`} autoPlay className="aspect-square max-h-[55vh] w-full rounded-2xl" />
        )}
        <p className="whitespace-pre-line text-lg leading-relaxed">{step.instruction}</p>
        <StepIngredients ids={step.ingredientIds} recipe={recipe} ingredients={ingredients} />
      </div>

      <div className="flex gap-2 border-t border-stone-100 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="ghost" className="flex-1" disabled={index === 0} onClick={() => go(-1)}>
          ← ก่อนหน้า
        </Button>
        <Button type="button" className="flex-1" onClick={() => (last ? onClose() : go(1))}>
          {last ? 'เสร็จแล้ว' : 'ถัดไป →'}
        </Button>
      </div>
    </div>,
    document.body,
  )
}
