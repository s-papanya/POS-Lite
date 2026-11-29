import { useCallback, useEffect, useState } from 'react'

/**
 * Runs `load` whenever `key` changes and exposes the result. Pass `key = null` to skip loading.
 * Stale responses (from an older key) are ignored.
 */
export function useApi<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>({ key: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (key === null) return
    let cancelled = false
    load().then(
      (data) => !cancelled && setState({ key, data }),
      (err: unknown) =>
        !cancelled && setState({ key, error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด' }),
    )
    return () => {
      cancelled = true
    }
    // `load` is expected to change together with `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const current = state.key === key
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
    reload,
  }
}
