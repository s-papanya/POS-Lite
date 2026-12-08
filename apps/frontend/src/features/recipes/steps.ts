import type { StepMedia } from '../../types/api'

/** A step while the recipe form is open (`key` keeps React rows stable while reordering). */
export interface StepDraft {
  key: number
  instruction: string
  media: StepMedia | null
  ingredientIds: number[]
}

let nextKey = 0
export const newStep = (s: Partial<Omit<StepDraft, 'key'>> = {}): StepDraft => ({
  key: nextKey++,
  instruction: '',
  media: null,
  ingredientIds: [],
  ...s,
})

