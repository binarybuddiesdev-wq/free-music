import { NextRequest, NextResponse } from 'next/server'
import { isVideoId, parseQuality } from '@/lib/media'
import { limited, upstreamError } from '@/lib/guard'
import { resolveStream } from '@/lib/ytm'

export const dynamic = 'force-dynamic'

/** Codec, bitrate and loudness of the audio a track will play (cached by the stream resolver, so usually instant). */
export async function GET(req: NextRequest) {
  const blocked = limited(req, 'stream-info', 120)
  if (blocked) return blocked
  const id = req.nextUrl.searchParams.get('id')
  if (!isVideoId(id)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  try {
    const { info } = await resolveStream(id, { quality: parseQuality(req.nextUrl.searchParams.get('q')) })
    return NextResponse.json(info, { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch {
    return upstreamError('Stream information unavailable')
  }
}
