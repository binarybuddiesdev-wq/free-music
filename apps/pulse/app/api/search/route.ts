import { NextRequest, NextResponse } from 'next/server'
import { clean, limited, upstreamError } from '@/lib/guard'
import { searchTracks } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'search', 90)
  if (blocked) return blocked
  const q = clean(req.nextUrl.searchParams.get('q'))
  const type = req.nextUrl.searchParams.get('type') === 'video' ? 'video' : 'song'
  if (!q) return NextResponse.json({ tracks: [] })
  try {
    return NextResponse.json({ tracks: await searchTracks(q, type) }, { headers: { 'Cache-Control': 'private, max-age=60' } })
  } catch {
    return upstreamError('Search is unavailable right now')
  }
}
