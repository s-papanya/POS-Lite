import type { Ingredient, Recipe } from '../../types/api'

/** How many batches of each recipe will be made: recipe id → batches. */
export type BakePlan = Record<number, number>

export interface ShoppingLine {
  ingredient: Ingredient
  /** Total amount the batches use, in the ingredient's unit. */
  needed: number
  /** Packs to buy (whole packs, rounded up). */
  packs: number
  /** Price of those packs. */
  cost: number
  /** Amount bought (packs × pack size) and what is left after the planned batches. */
  bought: number
  leftover: number
}

export interface ShoppingGroup {
  /** Where to buy; null when the ingredient has no shop. */
  shop: string | null
  lines: ShoppingLine[]
  total: number
}

/** What the bought packs are enough for, scaling every planned recipe by the same factor. */
export interface Capacity {
  /** Bought ÷ needed of the ingredient that runs out first (≥ 1, as packs are rounded up). */
  factor: number
  /** The ingredient that runs out first. */
  limit: Ingredient
  recipes: { recipe: Recipe; plannedPieces: number; possiblePieces: number }[]
}

export interface ShoppingList {
  groups: ShoppingGroup[]
  total: number
  /** Null when nothing is planned. */
  capacity: Capacity | null
}

/** Whole packs that cover `needed`; a tiny rounding excess (1000.0000001 g) does not add a pack. */
export const packsFor = (needed: number, packSize: number) => Math.max(1, Math.ceil(needed / packSize - 1e-9))

/** What to buy for a bake plan, grouped by shop (named shops first, alphabetically). */
export function shoppingList(plan: BakePlan, recipes: Recipe[], ingredients: Map<number, Ingredient>): ShoppingList {
  const needed = new Map<number, number>()
  for (const recipe of recipes) {
    const batches = plan[recipe.id] ?? 0
    if (!(batches > 0)) continue
    for (const item of recipe.items) {
      const quantity = Number(item.quantity)
      if (!ingredients.has(item.ingredientId) || !(quantity > 0)) continue
      needed.set(item.ingredientId, (needed.get(item.ingredientId) ?? 0) + quantity * batches)
    }
  }

  const byShop = new Map<string | null, ShoppingLine[]>()
  for (const [id, amount] of needed) {
    const ingredient = ingredients.get(id)!
    const packs = packsFor(amount, Number(ingredient.packSize))
    const bought = packs * Number(ingredient.packSize)
    const line = { ingredient, needed: amount, packs, cost: packs * Number(ingredient.packPrice), bought, leftover: bought - amount }
    const shop = ingredient.shop?.trim() || null
    byShop.set(shop, [...(byShop.get(shop) ?? []), line])
  }

  const groups = [...byShop.entries()]
    .map(([shop, lines]) => ({
      shop,
      lines: lines.sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'th')),
      total: lines.reduce((sum, l) => sum + l.cost, 0),
    }))
    .sort((a, b) => (a.shop === null ? 1 : b.shop === null ? -1 : a.shop.localeCompare(b.shop, 'th')))
  return { groups, total: groups.reduce((sum, g) => sum + g.total, 0), capacity: capacityOf(plan, recipes, groups) }
}

function capacityOf(plan: BakePlan, recipes: Recipe[], groups: ShoppingGroup[]): Capacity | null {
  let tightest: ShoppingLine | null = null
  for (const line of groups.flatMap((g) => g.lines)) {
    if (!tightest || line.bought / line.needed < tightest.bought / tightest.needed) tightest = line
  }
  if (!tightest) return null
  const factor = tightest.bought / tightest.needed
  const planned = recipes.filter((r) => (plan[r.id] ?? 0) > 0 && Number(r.yieldQty) > 0)
  return {
    factor,
    limit: tightest.ingredient,
    recipes: planned.map((recipe) => {
      const plannedPieces = plan[recipe.id]! * Number(recipe.yieldQty)
      return { recipe, plannedPieces, possiblePieces: Math.floor(plannedPieces * factor + 1e-9) }
    }),
  }
}
