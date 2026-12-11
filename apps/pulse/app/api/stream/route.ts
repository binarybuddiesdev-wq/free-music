import { NextRequest, NextResponse } from 'next/server'
import { boundRange, isVideoId, parseQuality, parseVideoHeight } from '@/lib/media'
import { limited } from '@/lib/guard'
import { forgetStream, resetStreamClient, resolveStream } from '@/lib/ytm'

export const dynamic = 'force-dynamic'

const PASS_THROUGH = ['content-length', 'content-range', 'accept-ranges', 'content-type'] as const

/**
 * Same-origin audio proxy. The browser plays /api/stream?id=…, which keeps the <audio> element CORS-clean
 * (Web Audio needs that) and lets seeking work: the Range header is forwarded to the media server.
 */
export async function GET(req: NextRequest) {
  const blocked = limited(req, 'stream', 600)
  if (blocked) return blocked
  const id = req.nextUrl.searchParams.get('id')
  if (!isVideoId(id)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const kind = req.nextUrl.searchParams.get('kind') === 'video' ? 'video' : 'audio'
  const options = { quality: parseQuality(req.nextUrl.searchParams.get('q')), kind, height: parseVideoHeight(req.nextUrl.searchParams.get('h')) } as const
  const range = boundRange(req.headers.get('range'))
  if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */*' } })
  const open = (url: string) => fetch(url, { headers: { Range: `bytes=${range.start}-${range.end}` }, signal: req.signal })

  try {
    let stream = await resolveStream(id, options)
    let upstream = await open(stream.url)
    if (upstream.status === 403 || upstream.status === 410) {
      // The URL went stale (or was tied to a session that is gone): resolve a fresh one once
      forgetStream(id)
      stream = await resolveStream(id, { ...options, fresh: true })
      upstream = await open(stream.url)
      if (upstream.status === 403 || upstream.status === 410) {
        // Fresh URLs refused too points at the session itself (rate-limited by cooldown inside): start a new one, once
        resetStreamClient()
        forgetStream(id)
        stream = await resolveStream(id, { ...options, fresh: true })
        upstream = await open(stream.url)
      }
    }
    if (upstream.status === 416) {
      // The player asked for bytes past the end of the file: tell it so, it is not a server fault
      return new Response(null, { status: 416, headers: { 'Content-Range': upstream.headers.get('content-range') ?? 'bytes */*' } })
    }
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json({ error: 'Stream unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
    }
    const headers = new Headers({ 'Cache-Control': 'private, no-store' })
    for (const name of PASS_THROUGH) {
      const value = upstream.headers.get(name)
      if (value) headers.set(name, value)
    }
    if (!headers.has('content-type')) headers.set('content-type', stream.mime)
    return new Response(upstream.body, { status: upstream.status, headers })
  } catch (err) {
    if (req.signal.aborted) return new Response(null, { status: 499 })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Stream unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
