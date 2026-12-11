'use client'
import { useEffect, useRef } from 'react'
import { currentTrack, usePlayer } from '@/stores/player'
import { activeLineIndex } from '@/lib/media'
import { Minus, Plus } from 'lucide-react'
import { clampOffset, formatOffset, lineDistance, OFFSET_STEP } from '@/lib/lyrics-offset'
import { useLyricsOffset } from '@/stores/lyrics-offset'
import { useApi } from '@/lib/use-api'
import type { Lyrics as LyricsData } from '@/lib/types'

/** Synced lyrics follow the song and scroll the current line to the middle; plain lyrics just scroll. */
export function Lyrics() {
  const track = usePlayer(currentTrack)
  const url = track ? `/api/lyrics?${new URLSearchParams({ id: track.id, title: track.title, artist: track.artists, album: track.album, duration: String(track.duration) })}` : null
  const { data, loading, error, reload } = useApi<{ lyrics: LyricsData | null }>(url)
  const lyrics = data?.lyrics ?? null
  const lines = lyrics?.lines ?? []
  const offset = useLyricsOffset((s) => (track ? s.offsets[track.id] ?? 0 : 0))
  const active = usePlayer((s) => (lyrics?.synced ? activeLineIndex(lines, s.progress + 0.15 + offset) : -1))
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
            style={{ '--d': lineDistance(i, active) } as React.CSSProperties}
            onClick={() => usePlayer.getState().seek(line.time)}
          >
            {line.text || '♪'}
          </button>
        ) : (
          <p key={i} className="lyric plain">{line.text || ' '}</p>
        ),
      )}
      <div className="lyrics-source">Lyrics · {lyrics.source}</div>
      {lyrics.synced && (
        <div className="lyrics-offset" role="group" aria-label="Lyrics timing">
          <button className="icon-btn" aria-label="Show lyrics earlier" onClick={() => useLyricsOffset.getState().set(track.id, clampOffset(offset - OFFSET_STEP))}><Minus size={16} /></button>
          <button className="link-btn" onClick={() => useLyricsOffset.getState().set(track.id, 0)} disabled={offset === 0}>{formatOffset(offset)}</button>
          <button className="icon-btn" aria-label="Show lyrics later" onClick={() => useLyricsOffset.getState().set(track.id, clampOffset(offset + OFFSET_STEP))}><Plus size={16} /></button>
        </div>
      )}
      <div className="lyrics-pad" />
    </div>
  )
}
