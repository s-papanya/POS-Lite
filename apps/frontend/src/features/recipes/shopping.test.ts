import { describe, expect, it } from 'vitest'
import type { Ingredient, Recipe } from '../../types/api'
import { byId } from './costing'
import { packsFor, shoppingList } from './shopping'

const ingredient = (id: number, name: string, packSize: string, packPrice: string, shop: string | null): Ingredient => ({
  id, name, unit: 'กรัม', packSize, packPrice, note: null, brand: null, shop, photo: null, updatedAt: '', recipeCount: 1,
})
const recipe = (id: number, items: [number, string][]): Recipe => ({
  id, name: `r${id}`, yieldQty: '12', yieldUnit: 'ชิ้น', sellingPrice: null, note: null, updatedAt: '', photo: null, video: null, steps: [],
  items: items.map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
})

const flour = ingredient(1, 'แป้งเค้ก', '1000', '45', 'แม็คโคร')
const butter = ingredient(2, 'เนยสด', '227', '95.5', 'แม็คโคร')
const eggs = ingredient(3, 'ไข่ไก่', '30', '120', null)
const cocoa = ingredient(4, 'ผงโกโก้', '500', '180', 'ร้านเบเกอรี่')
const map = byId([flour, butter, eggs, cocoa])
const brownie = recipe(1, [[1, '150'], [2, '113.5'], [3, '4'], [4, '60']])
const cake = recipe(2, [[1, '400'], [3, '6']])

describe('shopping list', () => {
  it('adds up every planned batch and rounds each ingredient up to whole packs', () => {
    const list = shoppingList({ 1: 3, 2: 2 }, [brownie, cake], map)
    const line = (id: number) => list.groups.flatMap((g) => g.lines).find((l) => l.ingredient.id === id)!
    expect(line(1)).toMatchObject({ needed: 150 * 3 + 400 * 2, packs: 2, cost: 90, bought: 2000, leftover: 750 }) // 1250 g → 2 × 1 kg
    expect(line(2)).toMatchObject({ needed: 340.5, packs: 2, cost: 191 })
    expect(line(3)).toMatchObject({ needed: 24, packs: 1, cost: 120 })
    expect(line(4)).toMatchObject({ needed: 180, packs: 1, cost: 180 })
    expect(list.total).toBe(90 + 191 + 120 + 180)
  })

  it('groups by shop, named shops first, and skips recipes not planned', () => {
    const list = shoppingList({ 1: 1, 2: 0 }, [brownie, cake], map)
    expect(list.groups.map((g) => g.shop)).toEqual(['แม็คโคร', 'ร้านเบเกอรี่', null]) // Thai order: ม before ร
    expect(list.groups[0]!.lines.map((l) => l.ingredient.name)).toEqual(['เนยสด', 'แป้งเค้ก'])
    expect(list.groups[0]!.total).toBe(45 + 95.5)
    expect(shoppingList({}, [brownie, cake], map)).toEqual({ groups: [], total: 0, capacity: null })
  })

  it('does not add a pack for a rounding excess', () => {
    expect(packsFor(1000.0000000001, 1000)).toBe(1)
    expect(packsFor(1000.01, 1000)).toBe(2)
    expect(packsFor(0.5, 1000)).toBe(1)
  })
})

describe('what the bought packs make', () => {
  it('scales the plan by the ingredient that runs out first', () => {
    // ไข่ 24 of 30 bought is the tightest (×1.25), before เนย 454/340.5 (×1.33) and แป้ง 2000/1250 (×1.6).
    const list = shoppingList({ 1: 3, 2: 2 }, [brownie, cake], map)
    const c = list.capacity!
    expect(c.limit.id).toBe(3)
    expect(c.factor).toBe(1.25)
    expect(c.recipes.map((r) => [r.recipe.id, r.plannedPieces, r.possiblePieces])).toEqual([[1, 36, 45], [2, 24, 30]])
  })

  it('equals the plan when the packs are used up exactly', () => {
    const exact = recipe(3, [[1, '500']])
    const c = shoppingList({ 3: 2 }, [exact], map).capacity!
    expect(c.factor).toBe(1)
    expect(c.recipes[0]).toMatchObject({ plannedPieces: 24, possiblePieces: 24 })
  })
})
