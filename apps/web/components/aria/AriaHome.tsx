'use client'
import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FadeImage } from '@/components/ui/FadeImage'
import { LazyMount } from '@/components/ui/LazyMount'
import { ContextMenu } from '@/components/ui/ContextMenu'
import { SeenSongsContext, type SeenSongs } from '@/components/home/SeenSongsContext'
import { useFreshSongs } from '@/components/home/useFreshSongs'
import { usePlayerStore } from '@/stores/player.store'
import { useSettingsStore } from '@/stores/settings.store'
import { useLibraryStore } from '@/stores/library.store'
import { sessionPage } from '@/lib/session'
import { fetchSectionSongs } from '@/lib/home-feed'
import { createSongSet, dedupSongs } from '@/lib/song-dedup'
import { onEnterSpace, sizedImage } from '@/lib/utils'
import type { Song } from '@/types/music'

const ROWS: { id: string; title: string }[] = [
  { id: 'new-releases', title: 'New Releases' },
  { id: 'trending', title: 'Trending Now' },
  { id: 'romance', title: 'Romance' },
  { id: 'party', title: 'Party & Dance' },
  { id: 'chill', title: 'Chill' },
  { id: 'workout', title: 'Workout' },
  { id: 'classics', title: 'Timeless Classics' },
  { id: 'devotional', title: 'Devotional' },
  { id: 'sad-songs', title: 'Late Night' },
  { id: 'throwback', title: 'Throwback' },
]

function useSection(id: string) {
  const language = useSettingsStore((s) => s.language)
  const page = sessionPage(`section:${id}:${language}`)
  const { data, isLoading } = useQuery<{ songs: Song[] }>({
    queryKey: ['section', id, language, page],
    queryFn: ({ signal }) => fetchSectionSongs(id, language, page, fetch, signal),
  })
  return { source: data?.songs, isLoading }
}

const PlayGlyph = () => <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
const PauseGlyph = () => <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>

/** Square artwork with the title and artist underneath; a small frosted play button appears on hover. */
function Card({ song, queue, index, wide }: { song: Song; queue: Song[]; index: number; wide?: boolean }) {
  const playSong = usePlayerStore((s) => s.playSong)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const isCurrent = usePlayerStore((s) => s.currentSong?.id === song.id)
  const playingThis = usePlayerStore((s) => s.currentSong?.id === song.id && s.isPlaying)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const act = () => (isCurrent ? togglePlay() : playSong(song, queue, index))
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        className={`ar-card${wide ? ' ar-card-wide' : ''}`}
        onClick={act}
        onKeyDown={(e) => onEnterSpace(e, act)}
        onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }) }}
        aria-label={`${song.title}, ${song.artist}`}
      >
        <div className="ar-art">
          {song.image && <FadeImage src={sizedImage(song.image, 500)} alt="" fill sizes={wide ? '(max-width: 900px) 90vw, 33vw' : '220px'} style={{ objectFit: 'cover' }} unoptimized />}
          <span className="ar-card-play" aria-hidden="true">{playingThis ? <PauseGlyph /> : <PlayGlyph />}</span>
        </div>
        <div className={isCurrent ? 'ar-card-title is-current' : 'ar-card-title'}>{song.title}</div>
        <div className="ar-card-sub">{song.artist}</div>
      </div>
      {ctx && <ContextMenu song={song} x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} />}
    </>
  )
}

function Heading({ title, scroller }: { title: string; scroller?: React.RefObject<HTMLDivElement | null> }) {
  const by = (dir: number) => scroller?.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.9, behavior: 'smooth' })
  return (
    <div className="ar-heading">
      <h2>{title}</h2>
      {scroller && (
        <div className="ar-arrows">
          <button onClick={() => by(-1)} aria-label={`${title}: scroll back`}><svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z" /></svg></button>
          <button onClick={() => by(1)} aria-label={`${title}: scroll forward`}><svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z" /></svg></button>
        </div>
      )}
    </div>
  )
}

function Rail({ title, songs, loading }: { title: string; songs: Song[]; loading: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  if (!loading && songs.length === 0) return null
  return (
    <section className="ar-section">
      <Heading title={title} scroller={ref} />
      <div className="ar-rail" ref={ref}>
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="ar-card"><div className="ar-art ar-skel" /><div className="ar-skel-line" /><div className="ar-skel-line short" /></div>)
          : songs.map((s, i) => <Card key={s.id} song={s} queue={songs} index={i} />)}
      </div>
    </section>
  )
}

function SectionRail({ id, title }: { id: string; title: string }) {
  const { source, isLoading } = useSection(id)
  const { songs, pending } = useFreshSongs(source, 14)
  return <Rail title={title} songs={songs} loading={isLoading || pending} />
}

/** "Top Picks": three large lockups with a small caption above, like the editorial row of a store front. */
function TopPicks() {
  const { source, isLoading } = useSection('trending')
  const { songs: fresh, pending } = useFreshSongs(source, 12)
  // Three different covers: a whole album often fills the top of a chart
  const songs = useMemo(() => fresh.filter((s, i, all) => all.findIndex((o) => o.image === s.image) === i).slice(0, 3), [fresh])
  const kickers = ['Top Pick', 'Trending', 'Hot Right Now']
  return (
    <section className="ar-section">
      <Heading title="Top Picks" />
      <div className="ar-picks">
        {isLoading || pending
          ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="ar-card ar-card-wide"><div className="ar-art ar-skel" /></div>)
          : songs.map((s, i) => (
              <div key={s.id} className="ar-pick">
                <div className="ar-kicker">{kickers[i] ?? 'Top Pick'}</div>
                <div className="ar-pick-title">{s.title}</div>
                <Card song={s} queue={songs} index={i} wide />
              </div>
            ))}
      </div>
    </section>
  )
}

/** "Top Songs": rows in three columns with a play button over the thumbnail on hover. */
function TopSongs() {
  const { source, isLoading } = useSection('top-charts')
  const { songs, pending } = useFreshSongs(source, 12)
  const playSong = usePlayerStore((s) => s.playSong)
  const currentId = usePlayerStore((s) => s.currentSong?.id)
  const loading = isLoading || pending
  if (!loading && songs.length === 0) return null
  return (
    <section className="ar-section">
      <Heading title="Top Songs" />
      <div className="ar-songs">
        {(loading ? Array.from({ length: 12 }) : songs).map((s, i) => {
          const song = s as Song | undefined
          if (!song) return <div key={i} className="ar-song"><div className="ar-song-art ar-skel" /><div className="ar-skel-line" /></div>
          const act = () => playSong(song, songs, i)
          return (
            <div key={song.id} role="button" tabIndex={0} className={currentId === song.id ? 'ar-song is-current' : 'ar-song'} onClick={act} onKeyDown={(e) => onEnterSpace(e, act)}>
              <div className="ar-song-art">
                {song.image && <FadeImage src={sizedImage(song.image, 150)} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} unoptimized />}
                <span className="ar-card-play" aria-hidden="true"><PlayGlyph /></span>
              </div>
              <div className="ar-song-text"><b>{song.title}</b><i>{song.artist}</i></div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function AriaHome() {
  const [seen] = useState(() => ({ current: createSongSet() }))
  const history = useLibraryStore((s) => s.history)
  const recent = useMemo(() => dedupSongs(history).slice(0, 14), [history])
  const ctx = useMemo<SeenSongs>(() => ({ seen, reserved: recent }), [seen, recent])
  return (
    <SeenSongsContext.Provider value={ctx}>
      <div className="ar-home">
        <h1 className="ar-title">Home</h1>
        <TopPicks />
        {recent.length > 0 && <Rail title="Recently Played" songs={recent} loading={false} />}
        <TopSongs />
        {ROWS.map((r) => <LazyMount key={r.id}><SectionRail id={r.id} title={r.title} /></LazyMount>)}
      </div>
    </SeenSongsContext.Provider>
  )
}
