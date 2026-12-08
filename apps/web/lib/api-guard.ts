import { NextResponse, type NextRequest } from 'next/server'
import { checkRateLimit, getClientIp } from './rate-limiter'

/** Edge-cacheable success responses: fresh for 5 min, stale-while-revalidate for a day. */
export const CACHE_PUBLIC = 'public, s-maxage=300, stale-while-revalidate=86400'
/** Failures must never be cached, or an upstream blip is served from the CDN for hours. */
export const CACHE_NONE = 'no-store'

export interface RateLimitGuard {
  /** `X-RateLimit-*` headers to spread into every response of the request. */
  headers: Record<string, string>
  /** Headers for a cacheable success response. */
  successHeaders: Record<string, string>
  /** Headers for an error response (never cached). */
  errorHeaders: Record<string, string>
  /** Set when the caller is over its budget: return it as-is. */
  blocked: NextResponse | null
}

/**
 * Applies the per-IP sliding-window limit shared by every public API route.
 * @param bucket   Namespace of the budget (e.g. `search`, `lyrics`)
 * @param limit    Requests allowed per `windowMs`
 */
export function guardRequest(req: NextRequest, bucket: string, limit: number, windowMs = 60_000): RateLimitGuard {
  const result = checkRateLimit(`${bucket}:${getClientIp(req)}`, limit, windowMs)
  const headers = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.reset),
  }
  const blocked = result.success
    ? null
    : NextResponse.json(
        { error: 'Too many requests. Please slow down.', retryAfter: result.reset },
        { status: 429, headers: { ...headers, 'Retry-After': String(result.reset), 'Cache-Control': CACHE_NONE } }
      )
  return {
    headers,
    successHeaders: { ...headers, 'Cache-Control': CACHE_PUBLIC },
    errorHeaders: { ...headers, 'Cache-Control': CACHE_NONE },
    blocked,
  }
}
