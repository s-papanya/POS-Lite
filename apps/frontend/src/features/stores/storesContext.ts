import { createContext, useContext } from 'react'
import type { Store } from '../../types/api'

/** Selected store id, or 'all' to combine every store. */
export type StoreSelection = number | 'all'

export interface StoresContextValue {
  /** All stores, including closed ones (isActive = false). */
  stores: Store[]
  activeStores: Store[]
  selected: StoreSelection
  setSelected: (selection: StoreSelection) => void
  /** storeId query value for the selection (undefined = all stores). */
  selectedStoreId: number | undefined
  reload: () => void
}

export const StoresContext = createContext<StoresContextValue | null>(null)

export function useStores() {
  const ctx = useContext(StoresContext)
  if (!ctx) throw new Error('useStores must be used inside StoresProvider')
  return ctx
}
