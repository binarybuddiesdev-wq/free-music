export interface Track {
  /** YouTube video id: the single identity of a track everywhere (queue, likes, stream URL). */
  id: string
  title: string
  artists: string
  album: string
  /** Seconds; 0 when unknown. */
  duration: number
  cover: string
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
