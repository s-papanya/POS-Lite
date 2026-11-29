import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Store } from '../../types/api'
import { ErrorText, Loading } from '../../components/ui'
import { StoresContext, type StoreSelection } from './storesContext'

const STORAGE_KEY = 'pos-lite:selected-store'

function readSelection(): StoreSelection {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw && raw !== 'all' && Number(raw) > 0 ? Number(raw) : 'all'
  } catch {
    return 'all'
  }
}

export function StoresProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi('stores', () =>
    api.get<{ stores: Store[] }>('/stores', { includeInactive: 'true' }),
  )
  const [rawSelected, setRawSelected] = useState<StoreSelection>(readSelection)

  const setSelected = useCallback((selection: StoreSelection) => {
    setRawSelected(selection)
    try {
      localStorage.setItem(STORAGE_KEY, String(selection))
    } catch {
      // Storage unavailable (private mode); the choice just won't be remembered.
    }
  }, [])

  const value = useMemo(() => {
    const stores = data?.stores ?? []
    const activeStores = stores.filter((s) => s.isActive)
    // Fall back to "all" if the remembered store no longer exists.
    const selected: StoreSelection =
      rawSelected !== 'all' && stores.some((s) => s.id === rawSelected) ? rawSelected : 'all'
    return {
      stores,
      activeStores,
      selected,
      setSelected,
      selectedStoreId: selected === 'all' ? undefined : selected,
      reload,
    }
  }, [data, rawSelected, setSelected, reload])

  if (error && !data) return <div className="p-4"><ErrorText message={error} /></div>
  if (!data) return <Loading />
  return <StoresContext.Provider value={value}>{children}</StoresContext.Provider>
}
