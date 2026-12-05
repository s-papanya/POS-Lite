import { useEffect, useRef, useState } from 'react'
import type { Ingredient, Recipe, StepMedia } from '../../types/api'
import { clipSrc } from './stepClip'

interface MediaProps {
  media: StepMedia
  /** e.g. "ขั้นที่ 2" */
  label: string
  /** Play as soon as it is shown (the full-screen viewer); otherwise it plays when tapped. */
  autoPlay?: boolean
  className?: string
}

/** A step's photo, or its clip looping without sound; tapping the clip plays or pauses it. */
export function StepMediaView({ media, label, autoPlay = false, className = '' }: MediaProps) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(autoPlay)

  // Stop a clip that scrolls out of sight, so a long list does not keep several playing.
  useEffect(() => {
    const el = video.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) el.pause()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (media.kind === 'image') return <img src={media.url} alt={label} loading="lazy" className={`object-cover ${className}`} />

  const toggle = () => {
    const el = video.current
    if (!el) return
    if (el.paused) void el.play().catch(() => setPlaying(false))
    else el.pause()
  }

  return (
    <button type="button" className={`relative block overflow-hidden bg-black ${className}`} aria-label={`${playing ? 'หยุด' : 'เล่น'}คลิป${label}`} onClick={toggle}>
      <video
        ref={video}
        src={clipSrc(media.url)}
        aria-label={`คลิป${label}`}
        className="size-full object-cover"
        muted
        loop
        playsInline
        autoPlay={autoPlay}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {!playing && (
        <span aria-hidden className="absolute inset-0 flex items-center justify-center bg-black/20">
          <span className="flex size-12 items-center justify-center rounded-full bg-white/90 pl-1 text-xl text-stone-900 shadow">▶</span>
        </span>
      )}
    </button>
  )
}

/** The ingredients a step uses, with the recipe's amount of each (`แป้ง 400 กรัม`). */
export function StepIngredients({ ids, recipe, ingredients }: { ids: number[]; recipe: Recipe; ingredients: Map<number, Ingredient> }) {
  if (ids.length === 0) return null
  const quantity = new Map(recipe.items.map((i) => [i.ingredientId, Number(i.quantity)]))
  return (
    <ul className="flex flex-wrap gap-1">
      {ids.map((id) => {
        const ingredient = ingredients.get(id)
        if (!ingredient) return null
        return (
          <li key={id} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
            {ingredient.name} {(quantity.get(id) ?? 0).toLocaleString('th-TH')} {ingredient.unit}
          </li>
        )
      })}
    </ul>
  )
}
