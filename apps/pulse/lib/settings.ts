import { MAX_CROSSFADE_SECONDS } from './audio-math.ts'
import { EQ_PRESETS, normalizeGains, type EqGains } from './equalizer.ts'
import type { AudioQuality } from './types'

/** User preferences. Everything here is persisted, so everything read back from storage goes through `sanitizeSettings`. */
export interface Settings {
  crossfadeSeconds: number
  speed: number
  eqEnabled: boolean
  eqGains: EqGains
  quality: AudioQuality
  normalizeVolume: boolean
  /** Music-video resolution; 0 picks one for the connection. */
  videoHeight: number
  /** Tint the app with colours taken from the current artwork. */
  artworkTheme: boolean
  /** Save every song you like for offline listening. */
  autoDownloadLiked: boolean
  /** Never download over a cellular connection or with data saver on. */
  wifiOnlyDownloads: boolean
  /** Turn off decorative motion (drifting backdrop, fades, scaling) on top of the system setting. */
  reduceMotion: boolean
  /** Show codec, bitrate and sample rate on the Now Playing screen. */
  statsForNerds: boolean
}

export const VIDEO_HEIGHTS = [360, 480, 720, 1080] as const

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const

export const DEFAULT_SETTINGS: Settings = {
  crossfadeSeconds: 0,
  speed: 1,
  eqEnabled: false,
  eqGains: EQ_PRESETS.Flat,
  quality: 'auto',
  normalizeVolume: true,
  videoHeight: 0,
  artworkTheme: true,
  autoDownloadLiked: false,
  wifiOnlyDownloads: true,
  reduceMotion: false,
  statsForNerds: false,
}

const QUALITIES: readonly AudioQuality[] = ['auto', 'high', 'low']

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof value === 'number' ? value : Number.NaN
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

/** Turns whatever was in storage (or an imported backup) into valid settings, falling back per field. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const d = DEFAULT_SETTINGS
  return {
    crossfadeSeconds: Math.round(clampNumber(r.crossfadeSeconds, 0, MAX_CROSSFADE_SECONDS, d.crossfadeSeconds)),
    speed: clampNumber(r.speed, 0.5, 2, d.speed),
    eqEnabled: bool(r.eqEnabled, d.eqEnabled),
    eqGains: r.eqGains === undefined ? d.eqGains : normalizeGains(r.eqGains),
    quality: QUALITIES.includes(r.quality as AudioQuality) ? (r.quality as AudioQuality) : d.quality,
    normalizeVolume: bool(r.normalizeVolume, d.normalizeVolume),
    videoHeight: (VIDEO_HEIGHTS as readonly number[]).includes(r.videoHeight as number) ? (r.videoHeight as number) : 0,
    artworkTheme: bool(r.artworkTheme, d.artworkTheme),
    autoDownloadLiked: bool(r.autoDownloadLiked, d.autoDownloadLiked),
    wifiOnlyDownloads: bool(r.wifiOnlyDownloads, d.wifiOnlyDownloads),
    reduceMotion: bool(r.reduceMotion, d.reduceMotion),
    statsForNerds: bool(r.statsForNerds, d.statsForNerds),
  }
}

/** What an `auto` quality means right now: data-saver and slow connections get the small stream. */
export function resolveQuality(quality: AudioQuality, connection: { saveData?: boolean; effectiveType?: string } | undefined): 'high' | 'low' {
  if (quality !== 'auto') return quality
  if (connection?.saveData) return 'low'
  return connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g' || connection?.effectiveType === '3g' ? 'low' : 'high'
}

/** The video height to request: the chosen one, or 360p on slow connections and 720p otherwise. */
export function resolveVideoHeight(height: number, connection: { saveData?: boolean; effectiveType?: string } | undefined): number {
  return height > 0 ? height : resolveQuality('auto', connection) === 'low' ? 360 : 720
}

/** Whether a download may start on this connection. */
export function downloadAllowed(wifiOnly: boolean, connection: { saveData?: boolean; type?: string } | undefined): boolean {
  if (!wifiOnly) return true
  return !(connection?.saveData || connection?.type === 'cellular')
}
