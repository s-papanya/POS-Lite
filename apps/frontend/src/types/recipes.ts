import type { Media } from './media'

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
}
