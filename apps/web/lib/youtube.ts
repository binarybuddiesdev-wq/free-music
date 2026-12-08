const API_KEY = process.env.YOUTUBE_API_KEY
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

/** Resolves a YouTube video id; `null` means "no match", a thrown error means the lookup itself failed. */
export async function getVideoId(title: string, artist: string): Promise<string | null> {
  const cleanTitle = title.replace(/\(.*?\)/g, '').trim() || title
  const primaryArtist = artist.split(',')[0].trim() || artist
  const q = encodeURIComponent(`${cleanTitle} ${primaryArtist} official video`)

  // 1. Official YouTube Data API v3 when YOUTUBE_API_KEY is configured
  if (API_KEY) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=id&type=video&q=${q}&key=${API_KEY}&maxResults=1`,
        { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) }
      )
      if (res.ok) {
        const json = await res.json()
        const videoId = json?.items?.[0]?.id?.videoId
        if (videoId) return videoId
      }
    } catch {
      // Quota / network error on the keyed API: fall through to the zero-config lookup
    }
  }

  // 2. Zero-config fallback: no API key required
  const res = await fetch(`https://www.youtube.com/results?search_query=${q}`, {
    headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`YouTube search responded with HTTP ${res.status}`)
  const html = await res.text()
  const match = html.match(/\/watch\?v=([a-zA-Z0-9_-]{11})/) || html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/)
  return match ? match[1] : null
}
