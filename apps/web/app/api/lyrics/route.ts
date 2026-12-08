import { NextRequest, NextResponse } from 'next/server'
import { getLyrics } from '@/lib/lrclib'
import { sanitizeString, sanitizeDuration } from '@/lib/security'
import { guardRequest } from '@/lib/api-guard'
import { logger } from '@/lib/logger'

export async function GET(req: NextRequest) {
  const guard = guardRequest(req, 'lyrics', 45)
  if (guard.blocked) return guard.blocked

  const { searchParams } = req.nextUrl
  const title = sanitizeString(searchParams.get('title'), 120)
  const artist = sanitizeString(searchParams.get('artist'), 100)
  const duration = sanitizeDuration(searchParams.get('duration'))

  if (!title) {
    return NextResponse.json({ lyrics: null }, { headers: guard.successHeaders })
  }

  try {
    const lyrics = await getLyrics(title, artist, duration)
    return NextResponse.json({ lyrics }, { headers: guard.successHeaders })
  } catch (err) {
    // An upstream outage is not "this song has no lyrics": answer with an uncacheable error
    logger.error('Error handling /api/lyrics request', err, { title, artist, duration })
    return NextResponse.json({ lyrics: null, error: 'Lyrics service unavailable' }, { status: 502, headers: guard.errorHeaders })
  }
}
