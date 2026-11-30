import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Category } from '../../types/api'

/** All categories, including hidden ones (isActive = false). */
export function useCategories() {
  const { data, error, reload } = useApi('categories', () =>
    api.get<{ categories: Category[] }>('/categories', { includeInactive: 'true' }),
  )
  return { categories: data?.categories, error, reload }
}
