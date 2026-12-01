import { useEffect, useSyncExternalStore } from 'react'
import { api } from '../../services/api'
import type { Category } from '../../types/api'

// One shared copy for every component that shows categories, so a change made in one place (e.g.
// adding a category in Settings) shows up everywhere without passing props between sections.
type State = { categories?: Category[]; error?: string }
let state: State = {}
let inFlight: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  listeners.forEach((l) => l())
}

function load() {
  inFlight ??= api
    .get<{ categories: Category[] }>('/categories', { includeInactive: 'true' })
    .then(
      (data) => set({ categories: data.categories }),
      (err: unknown) => set({ ...state, error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด' }),
    )
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** All categories, including hidden ones (isActive = false). Refreshed each time a screen mounts. */
export function useCategories() {
  const current = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    load()
  }, [])
  return { categories: current.categories, error: current.error, reload: () => void load() }
}
