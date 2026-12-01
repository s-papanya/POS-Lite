import type { Kind } from './common'

export interface Category {
  id: number
  name: string
  kind: Kind
  /** Set for subcategories. */
  parentId: number | null
  isActive: boolean
}
