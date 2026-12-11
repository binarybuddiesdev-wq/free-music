import 'server-only'
import { NextRequest, NextResponse } from 'next/server'
import { clientIp, isCrossSite } from './request'

/**
 * Small in-memory per-client limiter: enough to stop a runaway loop from hammering YouTube. Requests another site
 * makes through a visitor's browser are refused outright, so the API is not an open relay for other pages.
 */
const buckets = new Map<string, { count: number; resetAt: number }>()

export function limited(req: NextRequest, bucket: string, limit: number, windowMs = 60_000): NextResponse | null {
  if (isCrossSite(req.headers.get('sec-fetch-site'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const ip = clientIp(req.headers.get('x-forwarded-for'))
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt <= now) {
    if (buckets.size > 5000) buckets.clear()
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return null
  }
  entry.count += 1
  if (entry.count > limit) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(Math.ceil((entry.resetAt - now) / 1000)) } })
  }
  return null
}

export function upstreamError(message: string): NextResponse {
  // An upstream failure is an error, never an empty result that could be cached as "nothing found"
  return NextResponse.json({ error: message }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
}

export function clean(value: string | null, max = 150): string {
  return (value ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max)
}
