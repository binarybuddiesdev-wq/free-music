import { NextRequest, NextResponse } from 'next/server'
import { isVideoId } from '@/lib/media'
import { clean, limited } from '@/lib/guard'
import { lyricsFor } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'lyrics', 60)
  if (blocked) return blocked
  const p = req.nextUrl.searchParams
  const id = p.get('id')
  const title = clean(p.get('title'), 120)
  if (!isVideoId(id) || !title) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const lyrics = await lyricsFor(id, { title, artist: clean(p.get('artist'), 120), album: clean(p.get('album'), 120), duration: Number(p.get('duration')) || 0 })
  // "No lyrics" is a real answer and may be cached briefly; provider outages are swallowed inside lyricsFor
  return NextResponse.json({ lyrics }, { headers: { 'Cache-Control': lyrics ? 'private, max-age=86400' : 'private, max-age=300' } })
}
