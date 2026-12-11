import { NextRequest, NextResponse } from 'next/server'
import { limited, upstreamError } from '@/lib/guard'
import { homeFeed } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'home', 30)
  if (blocked) return blocked
  try {
    return NextResponse.json({ shelves: await homeFeed() }, { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch {
    return upstreamError('Home is unavailable right now')
  }
}
