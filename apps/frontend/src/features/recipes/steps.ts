import type { Media } from '../../types/api'

/** A step while the recipe form is open (`key` keeps React rows stable while reordering). */
export interface StepDraft {
  key: number
  instruction: string
  photo: Media | null
  ingredientIds: number[]
}

let nextKey = 0
export const newStep = (s: Partial<Omit<StepDraft, 'key'>> = {}): StepDraft => ({
  key: nextKey++,
  instruction: '',
  photo: null,
  ingredientIds: [],
  ...s,
})

