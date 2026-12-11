import { NextRequest, NextResponse } from 'next/server'
import { isVideoId } from '@/lib/media'
import { limited, upstreamError } from '@/lib/guard'
import { upNext } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'next', 60)
  if (blocked) return blocked
  const id = req.nextUrl.searchParams.get('id')
  if (!isVideoId(id)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  try {
    return NextResponse.json({ tracks: await upNext(id) }, { headers: { 'Cache-Control': 'private, max-age=600' } })
  } catch {
    return upstreamError('Recommendations are unavailable right now')
  }
}
