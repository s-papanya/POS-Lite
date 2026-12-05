/** A day or range when a store is closed outside its weekly schedule. */
export interface StoreClosure {
  id: number
  storeId: number
  storeName: string
  startDate: string
  endDate: string
  note: string | null
  createdByName: string | null
  createdAt: string
}
