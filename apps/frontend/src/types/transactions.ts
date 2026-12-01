import type { Kind } from './common'

export interface Transaction {
  id: number
  storeId: number
  storeName: string
  date: string
  kind: Kind
  categoryId: number
  categoryName: string
  amount: string
  note: string | null
  /** Optional details. */
  quantity: string | null
  unit: string | null
  unitPrice: string | null
  supplier: string | null
  channel: string | null
  customerCount: number | null
  paymentMethod: PaymentMethod | null
  createdAt: string
  createdByName: string | null
  updatedAt: string | null
  updatedByName: string | null
}

export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'credit' | 'other'
