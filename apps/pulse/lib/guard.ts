import 'server-only'
import { NextRequest, NextResponse } from 'next/server'

/** Small in-memory per-client limiter: enough to stop a runaway loop from hammering YouTube. */
const buckets = new Map<string, { count: number; resetAt: number }>()

export function limited(req: NextRequest, bucket: string, limit: number, windowMs = 60_000): NextResponse | null {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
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
