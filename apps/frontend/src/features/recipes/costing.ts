import type { Ingredient, RecipeItem } from '../../types/api'

/** Baht per one recipe unit of an ingredient, e.g. 45 baht / 1000 กรัม = 0.045. */
export const costPerUnit = (i: Pick<Ingredient, 'packSize' | 'packPrice'>) => Number(i.packPrice) / Number(i.packSize)

export interface CostLine {
  ingredient: Ingredient
  quantity: number
  cost: number
}

export interface RecipeCost {
  lines: CostLine[]
  /** Cost of one batch. */
  batchCost: number
  /** Cost of one piece (batch cost ÷ yield), or null without a valid yield. */
  unitCost: number | null
  /** Unit cost ÷ selling price (food cost %), or null without a price. */
  costRatio: number | null
  /** Selling price − unit cost. */
  profitPerUnit: number | null
}

/** Planned cost of a recipe at today's ingredient prices. Unknown or invalid lines are skipped. */
export function recipeCost(
  recipe: { items: RecipeItem[]; yieldQty: string; sellingPrice: string | null },
  ingredients: Map<number, Ingredient>,
): RecipeCost {
  const lines: CostLine[] = []
  for (const item of recipe.items) {
    const ingredient = ingredients.get(item.ingredientId)
    const quantity = Number(item.quantity)
    if (!ingredient || !(quantity > 0)) continue
    lines.push({ ingredient, quantity, cost: quantity * costPerUnit(ingredient) })
  }
  const batchCost = lines.reduce((sum, l) => sum + l.cost, 0)
  const yieldQty = Number(recipe.yieldQty)
  const unitCost = yieldQty > 0 ? batchCost / yieldQty : null
  const price = recipe.sellingPrice ? Number(recipe.sellingPrice) : 0
  return {
    lines,
    batchCost,
    unitCost,
    costRatio: unitCost !== null && price > 0 ? unitCost / price : null,
    profitPerUnit: unitCost !== null && price > 0 ? price - unitCost : null,
  }
}

/** Same bands as the Food Cost % advice in reports: up to 35% is healthy, over 40% is too thin. */
export function costRatioTone(ratio: number): 'good' | 'warn' | 'bad' {
  return ratio > 0.4 ? 'bad' : ratio > 0.35 ? 'warn' : 'good'
}

/** Small costs need more digits: 0.0450 → "0.045", 12.3456 → "12.35". */
export function formatCost(value: number): string {
  const digits = Math.abs(value) < 1 && value !== 0 ? 3 : 2
  return new Intl.NumberFormat('th-TH', { maximumFractionDigits: digits }).format(value)
}

export const byId = (ingredients: Ingredient[]) => new Map(ingredients.map((i) => [i.id, i]))
