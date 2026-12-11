// Pure helpers shared by the server routes and the UI. Relative imports only: Node runs the tests directly.

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

export function isVideoId(value: unknown): value is string {
  return typeof value === 'string' && VIDEO_ID.test(value)
}

/** Googleusercontent covers carry their size in the URL (`=w120-h120-...`); ask for a sharper one. */
export function sharpCover(url: string, size = 544): string {
  if (!url) return ''
  if (url.includes('googleusercontent.com') || url.includes('ggpht.com')) {
    return url.replace(/=w\d+-h\d+[^&]*$/, `=w${size}-h${size}-l90-rj`)
  }
  return url
}

export function formatTime(totalSeconds: number): string {
  const s = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** Only direct media hosts are proxied, so the stream route can never be pointed at an arbitrary URL. */
export function isMediaHost(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl)
    return url.protocol === 'https:' && (url.hostname === 'googlevideo.com' || url.hostname.endsWith('.googlevideo.com'))
  } catch {
    return false
  }
}

/** Seconds until a resolved stream URL stops working (`expire` is a unix timestamp), with a safety margin. */
export function secondsUntilExpiry(rawUrl: string, nowMs = Date.now(), marginSec = 300, fallbackSec = 3600): number {
  try {
    const expire = Number(new URL(rawUrl).searchParams.get('expire'))
    if (Number.isFinite(expire) && expire > 0) return Math.max(0, Math.floor(expire - nowMs / 1000) - marginSec)
  } catch {
    // Not a parseable URL: use the conservative fallback below
  }
  return fallbackSec
}

/** `[mm:ss.xx] text` lines → sorted timed lines. Lines with several stamps repeat; metadata tags are skipped. */
export function parseLrc(lrc: string): { time: number; text: string }[] {
  const out: { time: number; text: string }[] = []
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)]
    if (stamps.length === 0) continue
    const text = raw.replace(/\[[^\]]*\]/g, '').trim()
    for (const m of stamps) {
      const frac = m[3] ? Number(`0.${m[3]}`) : 0
      out.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text })
    }
  }
  return out.sort((a, b) => a.time - b.time)
}

/** Index of the line being sung at `position`, or -1 before the first line. Binary search: lyrics can be long. */
export function activeLineIndex(lines: { time: number }[], position: number): number {
  let lo = 0
  let hi = lines.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].time <= position) { found = mid; lo = mid + 1 } else hi = mid - 1
  }
  return found
}

/** Drops "(Official Video)"-style noise so lyric providers match the real song title. */
export function cleanTitle(title: string): string {
  return title
    .replace(/\s*[([](?:official|lyric|lyrics|audio|video|hd|4k|remaster(?:ed)?|from\b)[^)\]]*[)\]]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || title
}

/**
 * Media servers refuse open-ended ranges and anything over 1 MiB (checked live: 2 MiB answers 403). Turn whatever the browser asked for into a bounded
 * chunk; the browser simply asks for the next one. Returns null for a range we cannot honour.
 */
export function boundRange(header: string | null, chunk = 1024 * 1024): { start: number; end: number } | null {
  if (!header) return { start: 0, end: chunk - 1 }
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return null
  if (m[1] === '') return null // suffix ranges ("last N bytes") are not needed for playback
  const start = Number(m[1])
  const requested = m[2] === '' ? Infinity : Number(m[2])
  if (!Number.isSafeInteger(start) || requested < start) return null
  return { start, end: Math.min(requested, start + chunk - 1) }
}

/** The `q` query value of a stream request. Anything unrecognised means the best quality. */
export function parseQuality(value: string | null): 'high' | 'low' {
  return value === 'low' ? 'low' : 'high'
}

const VIDEO_HEIGHTS = [144, 240, 360, 480, 720, 1080, 1440, 2160]
/** The `h` query value of a video stream request: a listed height, or the default when missing or invalid. */
export function parseVideoHeight(value: string | null, fallback = 720): number {
  const n = Number(value)
  return VIDEO_HEIGHTS.includes(n) ? n : fallback
}
