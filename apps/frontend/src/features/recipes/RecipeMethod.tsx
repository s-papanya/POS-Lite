import { useCallback, useState } from 'react'
import type { Ingredient, Recipe } from '../../types/api'
import { Button } from '../../components/ui'
import { youtubeEmbedUrl } from '../media/youtube'
import { StepIngredients, StepMediaView } from './StepMediaView'
import { StepViewer } from './StepViewer'

/** วิธีทำ: the numbered steps with their photo or clip and ingredient amounts, then the video. */
export function RecipeMethod({ recipe, ingredients }: { recipe: Recipe; ingredients: Map<number, Ingredient> }) {
  const [viewing, setViewing] = useState<number | null>(null)
  const close = useCallback(() => setViewing(null), [])
  if (recipe.steps.length === 0 && !recipe.video) return null

  return (
    <div className="space-y-3 border-t border-stone-100 pt-2">
      {recipe.steps.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium">วิธีทำ</h3>
            <Button type="button" className="px-3 py-1.5 text-sm" onClick={() => setViewing(0)}>
              ▶ เริ่มทำตามสูตร
            </Button>
          </div>
          <ol className="space-y-3">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex gap-2.5" aria-label={`ขั้นที่ ${index + 1}`}>
                <button
                  type="button"
                  aria-label={`ดูขั้นที่ ${index + 1} เต็มจอ`}
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white"
                  onClick={() => setViewing(index)}
                >
                  {index + 1}
                </button>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="whitespace-pre-line">{step.instruction}</p>
                  <StepIngredients ids={step.ingredientIds} recipe={recipe} ingredients={ingredients} />
                  {step.media && <StepMediaView media={step.media} label={`ขั้นที่ ${index + 1}`} className="aspect-[4/3] w-full rounded-lg" />}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {recipe.video && (
        <div className="space-y-1">
          <h3 className="font-medium">วิดีโอ</h3>
          {recipe.video.type === 'youtube' ? (
            <iframe
              className="aspect-video w-full rounded-xl bg-stone-200"
              src={youtubeEmbedUrl(recipe.video.youtubeId)}
              title={`วิดีโอวิธีทำ ${recipe.name}`}
              loading="lazy"
              allow="encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              className="aspect-video w-full rounded-xl bg-black"
              src={recipe.video.url}
              aria-label={`วิดีโอวิธีทำ ${recipe.name}`}
              controls
              playsInline
              preload="metadata"
            />
          )}
        </div>
      )}
      {viewing !== null && <StepViewer recipe={recipe} ingredients={ingredients} start={viewing} onClose={close} />}
    </div>
  )
}
