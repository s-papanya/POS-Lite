import type { Ingredient, Recipe } from '../../types/api'
import { youtubeEmbedUrl } from '../media/youtube'

/** วิธีทำ: the numbered steps with their photos and ingredient amounts, then the video. */
export function RecipeMethod({ recipe, ingredients }: { recipe: Recipe; ingredients: Map<number, Ingredient> }) {
  if (recipe.steps.length === 0 && !recipe.video) return null
  const quantity = new Map(recipe.items.map((i) => [i.ingredientId, Number(i.quantity)]))

  return (
    <div className="space-y-3 border-t border-stone-100 pt-2">
      {recipe.steps.length > 0 && (
        <>
          <h3 className="font-medium">วิธีทำ</h3>
          <ol className="space-y-3">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex gap-2.5" aria-label={`ขั้นที่ ${index + 1}`}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="whitespace-pre-line">{step.instruction}</p>
                  {step.ingredientIds.length > 0 && (
                    <ul className="flex flex-wrap gap-1">
                      {step.ingredientIds.map((id) => {
                        const ingredient = ingredients.get(id)
                        if (!ingredient) return null
                        return (
                          <li key={id} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
                            {ingredient.name} {(quantity.get(id) ?? 0).toLocaleString('th-TH')} {ingredient.unit}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {step.photo && (
                    <img src={step.photo.url} alt={`ขั้นที่ ${index + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
                  )}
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
    </div>
  )
}
