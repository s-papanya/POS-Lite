import { describe, expect, it } from 'vitest'
import type { Ingredient } from '../../types/api'
import { byId, costPerUnit, costRatioTone, formatCost, piecesPerPack, recipeCost } from './costing'

const ingredient = (id: number, packSize: string, packPrice: string): Ingredient => ({
  id, name: `i${id}`, unit: 'กรัม', packSize, packPrice, note: null, brand: null, shop: null, photo: null, updatedAt: '', recipeCount: 0,
})

describe('recipe costing', () => {
  const flour = ingredient(1, '1000', '45') // 0.045 / g
  const butter = ingredient(2, '227', '95.5')
  const map = byId([flour, butter])

  it('prices an ingredient per recipe unit', () => {
    expect(costPerUnit(flour)).toBeCloseTo(0.045)
  })

  it('adds up a batch and divides by the yield', () => {
    const c = recipeCost(
      { yieldQty: '12', sellingPrice: '35', items: [{ ingredientId: 1, quantity: '200' }, { ingredientId: 2, quantity: '113.5' }] },
      map,
    )
    expect(c.batchCost).toBeCloseTo(9 + 47.75)
    expect(c.unitCost).toBeCloseTo(56.75 / 12)
    expect(c.costRatio).toBeCloseTo(56.75 / 12 / 35)
    expect(c.profitPerUnit).toBeCloseTo(35 - 56.75 / 12)
  })

  it('skips unknown ingredients and empty quantities; no price means no ratio', () => {
    const c = recipeCost(
      { yieldQty: '0', sellingPrice: null, items: [{ ingredientId: 9, quantity: '5' }, { ingredientId: 1, quantity: '' }] },
      map,
    )
    expect(c).toMatchObject({ lines: [], batchCost: 0, unitCost: null, costRatio: null, profitPerUnit: null })
  })

  it('grades food cost % and formats small costs with more digits', () => {
    expect([costRatioTone(0.3), costRatioTone(0.38), costRatioTone(0.5)]).toEqual(['good', 'warn', 'bad'])
    expect(formatCost(0.045)).toBe('0.045')
    expect(formatCost(12.3456)).toBe('12.35')
  })
})

describe('pieces per pack', () => {
  const flour = ingredient(1, '1000', '45')
  const butter = ingredient(2, '227', '95.5')
  const map = byId([flour, butter])

  it('says how many pieces one pack makes and which ingredient runs out first', () => {
    const r = piecesPerPack({ yieldQty: '20', items: [{ ingredientId: 1, quantity: '400' }, { ingredientId: 2, quantity: '100' }] }, map)
    expect(r.lines.map((l) => [l.ingredient.id, l.batches, l.pieces])).toEqual([[1, 2.5, 50], [2, 2.27, 45]])
    expect(r.limit?.ingredient.id).toBe(2)
  })

  it('rounds pieces down without float noise and skips invalid lines', () => {
    const r = piecesPerPack({ yieldQty: '3', items: [{ ingredientId: 1, quantity: '333.333' }, { ingredientId: 9, quantity: '1' }, { ingredientId: 2, quantity: '0' }] }, map)
    expect(r.lines).toHaveLength(1)
    expect(r.lines[0]!.pieces).toBe(9) // 3.00000300003 batches × 3
    expect(piecesPerPack({ yieldQty: '10', items: [{ ingredientId: 1, quantity: '100' }] }, map).lines[0]!.pieces).toBe(100)
    expect(piecesPerPack({ yieldQty: '12', items: [] }, map)).toEqual({ lines: [], limit: null })
  })
})
