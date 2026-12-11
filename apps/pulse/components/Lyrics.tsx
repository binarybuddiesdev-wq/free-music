'use client'
import { useEffect, useRef } from 'react'
import { currentTrack, usePlayer } from '@/stores/player'
import { activeLineIndex } from '@/lib/media'
import { useApi } from '@/lib/use-api'
import type { Lyrics as LyricsData } from '@/lib/types'

/** Synced lyrics follow the song and scroll the current line to the middle; plain lyrics just scroll. */
export function Lyrics() {
  const track = usePlayer(currentTrack)
  const url = track ? `/api/lyrics?${new URLSearchParams({ id: track.id, title: track.title, artist: track.artists, album: track.album, duration: String(track.duration) })}` : null
  const { data, loading, error, reload } = useApi<{ lyrics: LyricsData | null }>(url)
  const lyrics = data?.lyrics ?? null
  const lines = lyrics?.lines ?? []
  const active = usePlayer((s) => (lyrics?.synced ? activeLineIndex(lines, s.progress + 0.15) : -1))
  const activeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [active])

  if (!track) return null
  if (loading) return <div className="lyrics-state"><span className="spin-dot" />Finding lyrics…</div>
  if (error) return <div className="lyrics-state">Lyrics could not be loaded. <button className="link-btn" onClick={reload}>Try again</button></div>
  if (!lyrics) return <div className="lyrics-state">No lyrics for this song</div>

  return (
    <div className="lyrics" data-synced={lyrics.synced}>
      <div className="lyrics-pad" />
      {lines.map((line, i) =>
        lyrics.synced ? (
          <button
            key={i}
            ref={i === active ? activeRef : undefined}
            className={`lyric${i === active ? ' is-active' : i < active ? ' is-past' : ''}`}
            onClick={() => usePlayer.getState().seek(line.time)}
          >
            {line.text || '♪'}
          </button>
        ) : (
          <p key={i} className="lyric plain">{line.text || ' '}</p>
        ),
      )}
      <div className="lyrics-source">Lyrics · {lyrics.source}</div>
      <div className="lyrics-pad" />
    </div>
  )
}
