import type { NextRequest } from 'next/server'

interface RateLimitRecord {
  timestamps: number[]
}

const rateLimitMap = new Map<string, RateLimitRecord>()

// Periodically clean up stale records every 5 minutes to prevent memory leaks
let lastCleanup = Date.now()
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000
const MAX_ENTRIES = 50_000 // Upper bound for memory safety under million-user traffic

function cleanupStaleRecords(now: number, maxWindowMs: number) {
  const isOverCapacity = rateLimitMap.size >= MAX_ENTRIES
  if (now - lastCleanup < CLEANUP_INTERVAL_MS && !isOverCapacity) return
  lastCleanup = now

  for (const [key, record] of rateLimitMap.entries()) {
    const validTimestamps = record.timestamps.filter((ts) => now - ts < maxWindowMs)
    if (validTimestamps.length === 0) {
      rateLimitMap.delete(key)
    } else {
      record.timestamps = validTimestamps
    }
  }

  // If still over capacity under extreme DDoS or million-user spikes, prune oldest entries
  if (rateLimitMap.size >= MAX_ENTRIES) {
    const keysToDelete = Array.from(rateLimitMap.keys()).slice(0, 10_000)
    for (const k of keysToDelete) {
      rateLimitMap.delete(k)
    }
  }
}

export interface RateLimitResult {
  success: boolean
  limit: number
  remaining: number
  reset: number // Seconds until reset
}

/**
 * Sliding window rate limiter.
 *
 * @param key Unique identifier (e.g. client IP + route identifier)
 * @param limit Maximum allowed requests within the time window
 * @param windowMs Time window in milliseconds (default: 60,000ms = 1 min)
 */
export function checkRateLimit(key: string, limit = 60, windowMs = 60000): RateLimitResult {
  const now = Date.now()
  cleanupStaleRecords(now, windowMs)

  let record = rateLimitMap.get(key)
  if (!record) {
    record = { timestamps: [] }
    rateLimitMap.set(key, record)
  }

  // Timestamps are appended in order: expired ones sit at the head, so find the cut once instead of re-filtering
  const windowStart = now - windowMs
  let firstLive = 0
  while (firstLive < record.timestamps.length && record.timestamps[firstLive] <= windowStart) firstLive++
  if (firstLive > 0) record.timestamps = record.timestamps.slice(firstLive)

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0]
    const resetMs = Math.max(0, oldestTimestamp + windowMs - now)
    return {
      success: false,
      limit,
      remaining: 0,
      reset: Math.ceil(resetMs / 1000),
    }
  }

  // Record this request
  record.timestamps.push(now)
  const remaining = Math.max(0, limit - record.timestamps.length)
  const oldestTimestamp = record.timestamps[0]
  const resetMs = Math.max(0, oldestTimestamp + windowMs - now)

  return {
    success: true,
    limit,
    remaining,
    reset: Math.ceil(resetMs / 1000),
  }
}

function readTrustedProxyCount(): number {
  const raw = typeof process !== 'undefined' ? process.env?.TRUSTED_PROXY_COUNT : undefined
  const n = Number.parseInt(raw ?? '', 10)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

/**
 * Client IP from request headers. A client can put anything at the START of `x-forwarded-for`, but
 * every trusted proxy APPENDS the address it saw, so the entry `trustedProxies` places from the right
 * is the first one we can believe (set TRUSTED_PROXY_COUNT when more than one proxy sits in front).
 * Headers a platform overwrites itself (Vercel, Cloudflare) take precedence.
 */
export function clientIpFromHeaders(
  get: (name: string) => string | null,
  trustedProxies = readTrustedProxyCount()
): string {
  for (const name of ['x-vercel-forwarded-for', 'cf-connecting-ip']) {
    const value = get(name)?.trim()
    if (value) return value.split(',')[0].trim()
  }

  const forwardedFor = get('x-forwarded-for')
  if (forwardedFor) {
    const hops = forwardedFor.split(',').map((h) => h.trim()).filter(Boolean)
    if (hops.length > 0) return hops[Math.max(0, hops.length - Math.max(1, trustedProxies))]
  }

  const realIp = get('x-real-ip')?.trim()
  if (realIp) return realIp

  return '127.0.0.1'
}

/** Extracts the client IP from a NextRequest. */
export function getClientIp(req: NextRequest): string {
  return clientIpFromHeaders((name) => req.headers.get(name))
}

/**
 * Clears the in-memory rate limit map (useful for test isolation).
 */
export function resetRateLimiter(): void {
  rateLimitMap.clear()
}
