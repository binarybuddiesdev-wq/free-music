import { NextRequest, NextResponse } from 'next/server'
import { clean, limited, upstreamError } from '@/lib/guard'
import { collection } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'collection', 60)
  if (blocked) return blocked
  const kind = req.nextUrl.searchParams.get('kind')
  const id = clean(req.nextUrl.searchParams.get('id'), 80)
  if ((kind !== 'playlist' && kind !== 'album') || !/^[A-Za-z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }
  try {
    return NextResponse.json(await collection(kind, id), { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch {
    return upstreamError('This collection could not be loaded')
  }
}
