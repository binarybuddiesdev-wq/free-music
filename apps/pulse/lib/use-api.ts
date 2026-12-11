'use client'
import { useCallback, useEffect, useState } from 'react'

interface ApiState<T> { data: T | null; error: string | null; loading: boolean; reload: () => void }

/** GET a JSON endpoint; `url` null means "not yet". A non-2xx answer is an error, never empty data. */
export function useApi<T>(url: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(url !== null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (url === null) { setData(null); setError(null); setLoading(false); return }
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error((json as { error?: string } | null)?.error ?? `Request failed (${res.status})`)
        return json as T
      })
      .then((json) => { setData(json); setLoading(false) })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Something went wrong')
        setLoading(false)
      })
    return () => controller.abort()
  }, [url, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { data, error, loading, reload }
}

export const streamUrl = (id: string, quality: 'high' | 'low' = 'high') => `/api/stream?id=${id}${quality === 'low' ? '&q=low' : ''}`
