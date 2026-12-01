import type { Kind } from './common'

export interface QuickPreviewItem {
  sourceText: string
  name: string
  kind: Kind
  amount: string | null
  quantity: string | null
  unit: string | null
  categoryId: number | null
  categoryName: string | null
  /** Recorded straight away when saved; otherwise it waits for an admin. */
  ready: boolean
}

export interface QuickPreview {
  storeId: number | null
  date: string
  items: QuickPreviewItem[]
}

export interface QuickEntryItem {
  id: number
  quickEntryId: number
  sourceText: string
  name: string
  kind: Kind
  amount: string | null
  quantity: string | null
  unit: string | null
  categoryId: number | null
  categoryName: string | null
  status: 'pending' | 'recorded' | 'dismissed'
  transactionId: number | null
  storeId: number
  storeName: string
  date: string
  message: string
  createdAt: string
  createdByName: string | null
}

export interface PendingQuickItem extends QuickEntryItem {
  suggestedCategoryId: number | null
}

export interface CategoryKeyword {
  id: number
  keyword: string
  kind: Kind
  categoryId: number
  categoryName: string
}
