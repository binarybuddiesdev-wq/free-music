import { NextRequest, NextResponse } from 'next/server'
import { clean, limited, upstreamError } from '@/lib/guard'
import { searchSuggestions } from '@/lib/ytm'

export async function GET(req: NextRequest) {
  const blocked = limited(req, 'suggest', 240)
  if (blocked) return blocked
  const q = clean(req.nextUrl.searchParams.get('q'), 80)
  if (!q) return NextResponse.json({ suggestions: [] })
  try {
    return NextResponse.json({ suggestions: await searchSuggestions(q) })
  } catch {
    return upstreamError('Suggestions are unavailable right now')
  }
}
