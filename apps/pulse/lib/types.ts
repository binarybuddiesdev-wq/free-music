export interface Track {
  /** YouTube video id: the single identity of a track everywhere (queue, likes, stream URL). */
  id: string
  title: string
  artists: string
  album: string
  /** Seconds; 0 when unknown. */
  duration: number
  cover: string
  /** True when this id is a music video rather than the audio-only song. */
  video?: boolean
}

export interface LyricLine {
  /** Seconds from the start of the track. */
  time: number
  text: string
}

export interface Lyrics {
  synced: boolean
  lines: LyricLine[]
  source: string
}

export interface Shelf {
  title: string
  tracks: Track[]
}

export type AudioQuality = 'auto' | 'high' | 'low'

/** What the server knows about the audio it resolved for a track (shown in "stats for nerds", drives normalization). */
export interface StreamInfo {
  mime: string
  codec: string
  bitrate: number
  sampleRate: number | null
  channels: number | null
  loudnessDb: number | null
  quality: Exclude<AudioQuality, 'auto'>
  /** Video streams only: the heights on offer and the one chosen. */
  heights?: number[]
  height?: number
}
