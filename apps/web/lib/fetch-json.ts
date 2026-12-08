/** Error raised for a non-2xx API response, carrying the status so callers can branch on it. */
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, url: string) {
    super(`Request to ${url.split('?')[0]} failed: HTTP ${status}`)
    this.name = 'HttpError'
    this.status = status
  }
}

/**
 * fetch + JSON that REJECTS on HTTP errors. Without this, a 429/502 JSON body resolves as if it were
 * data and React Query caches the failure instead of retrying.
 */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) throw new HttpError(res.status, url)
  return (await res.json()) as T
}
