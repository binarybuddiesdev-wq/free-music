import { NextRequest, NextResponse } from 'next/server'
import { isVideoId } from '@/lib/media'
import { clean, limited, upstreamError } from '@/lib/guard'
import { counterpartOf } from '@/lib/ytm'

export const dynamic = 'force-dynamic'

/** The other version of a track: its music video (want=video) or its album song (want=song). `track` is null if none. */
export async function GET(req: NextRequest) {
  const blocked = limited(req, 'counterpart', 60)
  if (blocked) return blocked
  const p = req.nextUrl.searchParams
  const id = p.get('id')
  const title = clean(p.get('title'), 120)
  const want = p.get('want') === 'song' ? 'song' : 'video'
  if (!isVideoId(id) || !title) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  try {
    const track = await counterpartOf({ id, title, artist: clean(p.get('artist'), 120), duration: Number(p.get('duration')) || 0 }, want)
    return NextResponse.json({ track }, { headers: { 'Cache-Control': 'private, max-age=600' } })
  } catch {
    return upstreamError('Could not look up the other version')
  }
}
