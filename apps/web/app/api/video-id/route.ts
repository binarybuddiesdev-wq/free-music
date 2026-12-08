import { NextRequest, NextResponse } from 'next/server'
import { getVideoId } from '@/lib/youtube'
import { sanitizeString } from '@/lib/security'
import { guardRequest } from '@/lib/api-guard'
import { logger } from '@/lib/logger'

export async function GET(req: NextRequest) {
  const guard = guardRequest(req, 'video-id', 45)
  if (guard.blocked) return guard.blocked

  const { searchParams } = req.nextUrl
  const title = sanitizeString(searchParams.get('title'), 120)
  const artist = sanitizeString(searchParams.get('artist'), 100)

  if (!title) {
    return NextResponse.json({ videoId: null }, { headers: guard.successHeaders })
  }

  try {
    const videoId = await getVideoId(title, artist)
    return NextResponse.json({ videoId }, { headers: guard.successHeaders })
  } catch (err) {
    logger.error('Error handling /api/video-id request', err, { title, artist })
    return NextResponse.json({ videoId: null, error: 'Video lookup unavailable' }, { status: 502, headers: guard.errorHeaders })
  }
}
