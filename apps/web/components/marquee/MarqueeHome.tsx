'use client'
import { useMemo, useState } from 'react'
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
import { formatDuration, onEnterSpace, sizedImage } from '@/lib/utils'
import type { Song } from '@/types/music'

const WALL: { id: string; title: string }[] = [
  { id: 'new-releases', title: 'Just dropped' },
  { id: 'trending', title: 'Everyone’s on this' },
  { id: 'romance', title: 'Heart on sleeve' },
  { id: 'party', title: 'Turn it up' },
  { id: 'chill', title: 'Slow down' },
  { id: 'workout', title: 'Go harder' },
  { id: 'classics', title: 'Evergreen' },
  { id: 'devotional', title: 'Peace' },
  { id: 'sad-songs', title: 'After midnight' },
  { id: 'throwback', title: 'Rewind' },
]

const LANGS = [
  { label: 'My language', value: undefined },
  { label: 'Telugu', value: 'telugu' },
  { label: 'Hindi', value: 'hindi' },
] as const

function useSection(id: string, language: string | undefined) {
  const storeLanguage = useSettingsStore((s) => s.language)
  const lang = language ?? storeLanguage
  const page = sessionPage(`section:${id}:${lang}`)
  const { data, isLoading } = useQuery<{ songs: Song[] }>({
    queryKey: ['section', id, lang, page],
    queryFn: ({ signal }) => fetchSectionSongs(id, lang, page, fetch, signal),
  })
  return { source: data?.songs, isLoading }
}

function Play({ size = 22 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size} aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
}

/** Poster: the first song of Trending as a full-width colour block with a headline-sized title. */
function Hero({ language }: { language: string | undefined }) {
  const { source, isLoading } = useSection('trending', language)
  const { songs, pending } = useFreshSongs(source, 12)
  const playSong = usePlayerStore((s) => s.playSong)
  const hero = songs[0]

  if (isLoading || pending || !hero) return <div className="mq-hero mq-skel" aria-busy="true" />
  return (
    <section className="mq-hero" aria-label="Featured">
      <div className="mq-hero-copy">
        <div className="mq-kicker">No. 1 right now</div>
        <h1 className="mq-hero-title">{hero.title}</h1>
        <div className="mq-hero-artist">{hero.artist}</div>
        <div className="mq-hero-actions">
          <button className="mq-btn mq-btn-solid" onClick={() => playSong(hero, songs, 0)}><Play /> Play</button>
          <button className="mq-btn" onClick={() => playSong(songs[1] ?? hero, songs, songs[1] ? 1 : 0)}>Next up →</button>
        </div>
      </div>
      <button className="mq-hero-art" onClick={() => playSong(hero, songs, 0)} aria-label={`Play ${hero.title}`}>
        {hero.image && <FadeImage src={sizedImage(hero.image, 500)} alt="" fill sizes="(max-width: 900px) 80vw, 420px" style={{ objectFit: 'cover' }} unoptimized priority />}
      </button>
    </section>
  )
}

/** The chart: huge outlined numerals, one row per song. */
function Chart({ language }: { language: string | undefined }) {
  const { source, isLoading } = useSection('top-charts', language)
  const { songs, pending } = useFreshSongs(source, 10)
  const playSong = usePlayerStore((s) => s.playSong)
  const currentId = usePlayerStore((s) => s.currentSong?.id)
  const loading = isLoading || pending
  if (!loading && songs.length === 0) return null
  return (
    <section className="mq-chart" aria-label="Top ten">
      <h2 className="mq-h2">Top <span>10</span></h2>
      <ol>
        {(loading ? Array.from({ length: 10 }) : songs).map((s, i) => {
          const song = s as Song | undefined
          return (
            <li key={song?.id ?? i}>
              {song ? (
                <div
                  role="button"
                  tabIndex={0}
                  className={currentId === song.id ? 'mq-chart-row is-current' : 'mq-chart-row'}
                  onClick={() => playSong(song, songs, i)}
                  onKeyDown={(e) => onEnterSpace(e, () => playSong(song, songs, i))}
                >
                  <span className="mq-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="mq-chart-thumb">{song.image && <FadeImage src={sizedImage(song.image, 150)} alt="" fill sizes="56px" style={{ objectFit: 'cover' }} unoptimized />}</span>
                  <span className="mq-chart-text"><b>{song.title}</b><i>{song.artist}</i></span>
                  <span className="mq-chart-time">{formatDuration(song.duration)}</span>
                </div>
              ) : (
                <div className="mq-chart-row mq-skel"><span className="mq-num">{String(i + 1).padStart(2, '0')}</span></div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Tile({ song, queue, index, big }: { song: Song; queue: Song[]; index: number; big: boolean }) {
  const playSong = usePlayerStore((s) => s.playSong)
  const isCurrent = usePlayerStore((s) => s.currentSong?.id === song.id)
  const liked = useLibraryStore((s) => Boolean(s.likedSongs[song.id]))
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  return (
    <>
      <button
        className={`mq-tile${big ? ' mq-tile-big' : ''}${isCurrent ? ' is-current' : ''}`}
        onClick={() => playSong(song, queue, index)}
        onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }) }}
        title={song.title}
      >
        {song.image && <FadeImage src={sizedImage(song.image, big ? 500 : 150)} alt="" fill sizes={big ? '(max-width: 700px) 100vw, 400px' : '200px'} style={{ objectFit: 'cover' }} unoptimized />}
        <span className="mq-tile-cap">
          <b>{song.title}</b>
          <i>{song.artist}</i>
        </span>
        {liked && <span className="mq-tile-like" aria-label="Liked">♥</span>}
        <span className="mq-tile-play" aria-hidden="true"><Play size={26} /></span>
      </button>
      {ctx && <ContextMenu song={song} x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} />}
    </>
  )
}

/** One band of the wall: a big label, then a mosaic whose first tile is double size. */
function Band({ id, title, index, language }: { id: string; title: string; index: number; language: string | undefined }) {
  const { source, isLoading } = useSection(id, language)
  const { songs, pending } = useFreshSongs(source, 11)
  const loading = isLoading || pending
  if (!loading && songs.length === 0) return null
  return (
    <section className="mq-band">
      <h2 className="mq-h2"><em>{String(index + 1).padStart(2, '0')}</em>{title}</h2>
      <div className="mq-mosaic">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className={i === 0 ? 'mq-tile mq-tile-big mq-skel' : 'mq-tile mq-skel'} />)
          : songs.map((song, i) => <Tile key={song.id} song={song} queue={songs} index={i} big={i === 0} />)}
      </div>
    </section>
  )
}

export function MarqueeHome() {
  const [seen] = useState(() => ({ current: createSongSet() }))
  const history = useLibraryStore((s) => s.history)
  const [lang, setLang] = useState<string | undefined>(undefined)
  const listenAgain = useMemo(() => dedupSongs(history).slice(0, 10), [history])
  const ctx = useMemo<SeenSongs>(() => ({ seen, reserved: listenAgain }), [seen, listenAgain])

  return (
    <SeenSongsContext.Provider value={ctx}>
      <div className="mq-home" key={lang ?? 'default'}>
        <div className="mq-langs" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.label} className="mq-pill" aria-pressed={lang === l.value} onClick={() => setLang(l.value)}>{l.label}</button>
          ))}
        </div>
        <Hero language={lang} />
        <Chart language={lang} />
        {listenAgain.length > 0 && (
          <section className="mq-band">
            <h2 className="mq-h2"><em>↺</em>Pick up where you left</h2>
            <div className="mq-mosaic">
              {listenAgain.map((song, i) => <Tile key={song.id} song={song} queue={listenAgain} index={i} big={i === 0 && listenAgain.length >= 4} />)}
            </div>
          </section>
        )}
        {WALL.map((w, i) => (
          <LazyMount key={w.id}><Band id={w.id} title={w.title} index={i} language={lang} /></LazyMount>
        ))}
      </div>
    </SeenSongsContext.Provider>
  )
}
