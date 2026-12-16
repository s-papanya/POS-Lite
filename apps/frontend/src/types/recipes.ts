import type { Media, StepMedia } from './media'

export interface Ingredient {
  id: number
  name: string
  /** The unit recipes use, e.g. กรัม. */
  unit: string
  /** One purchase: `packSize` `unit` for `packPrice` baht, e.g. 1000 กรัม for 45. */
  packSize: string
  packPrice: string
  note: string | null
  brand: string | null
  /** Where it is bought, e.g. แม็คโคร. */
  shop: string | null
  /** Photo of the product to buy. */
  photo: Media | null
  updatedAt: string
  recipeCount: number
}

export interface RecipeItem {
  ingredientId: number
  quantity: string
}

export interface Recipe {
  id: number
  name: string
  /** One batch makes `yieldQty` `yieldUnit`, e.g. 12 ชิ้น. */
  yieldQty: string
  yieldUnit: string
  sellingPrice: string | null
  note: string | null
  updatedAt: string
  items: RecipeItem[]
  /** Photo of the finished product. */
  photo: Media | null
  video: RecipeVideo | null
  steps: RecipeStep[]
}

/** A YouTube video (shown with youtube-nocookie) or a clip uploaded in the app. */
export type RecipeVideo = { type: 'youtube'; youtubeId: string } | ({ type: 'file' } & Media)

export interface RecipeStep {
  instruction: string
  /** A photo or a short clip (≤ 15 s) that plays on a loop. */
  media: StepMedia | null
  /** Ingredients of the recipe this step uses (their amounts come from the recipe's items). */
  ingredientIds: number[]
}
