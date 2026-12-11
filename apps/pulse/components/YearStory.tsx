'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { Cover } from './Cover'
import { formatListening, summarize } from '@/lib/listening-stats'
import { buildSlides, hourLabel, monthName, PERSONALITY_COPY, shortDate, type Slide } from '@/lib/replay-year'
import { allBuckets } from '@/stores/stats'

const SLIDE_MS = 6500
const HUES = [265, 40, 150, 215, 330, 20, 190, 290, 100, 350, 240, 170]

/** A year in review shown as a story: tap or use the arrow keys to move, it advances on its own. */
export function YearStory({ onClose }: { onClose: () => void }) {
  const year = new Date().getFullYear()
  const slides = useMemo(() => {
    const buckets = allBuckets()
    return buildSlides(summarize(buckets, `${year}-01-01`, `${year}-12-31`), buckets, year)
  }, [year])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const last = slides.length - 1

  const go = (to: number) => { if (to < 0) return; if (to > last) onClose(); else setIndex(to) }

  useEffect(() => { dialog.current?.focus() }, [])
  useEffect(() => {
    if (paused || slides.length === 0) return
    const t = window.setTimeout(() => go(index + 1), SLIDE_MS)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, slides.length])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose() }
    else if (e.key === 'ArrowRight') go(index + 1)
    else if (e.key === 'ArrowLeft') go(index - 1)
    else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p) }
  }

  return (
    <div ref={dialog} tabIndex={-1} className="story" role="dialog" aria-modal="true" aria-label={`${year} in review`} onKeyDown={onKey} style={{ '--hue': HUES[index % HUES.length] } as React.CSSProperties}>
      {slides.length === 0 ? (
        <div className="story-body"><h2>Not enough listening yet</h2><p>Play some music this year and come back.</p><button className="btn" onClick={onClose}>Close</button></div>
      ) : (
        <>
          <div className="story-bars" aria-hidden="true">
            {slides.map((_, i) => <span key={i} className={i < index ? 'is-done' : i === index ? 'is-live' : ''} style={i === index ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' } : undefined} />)}
          </div>
          <div className="story-top">
            <button className="glass-btn small" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Resume' : 'Pause'}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
            <button className="glass-btn small" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </div>
          <button className="story-zone left" aria-label="Previous" onClick={() => go(index - 1)} />
          <button className="story-zone right" aria-label="Next" onClick={() => go(index + 1)} />
          <div className="story-body" key={index} aria-live="polite"><SlideView slide={slides[index]} /></div>
          <div className="story-nav" aria-hidden="true"><ChevronLeft size={18} />{index + 1} / {slides.length}<ChevronRight size={18} /></div>
        </>
      )}
    </div>
  )
}

function SlideView({ slide }: { slide: Slide }) {
  switch (slide.kind) {
    case 'opener': return <><p className="story-eyebrow">Pulse Replay</p><h2 className="story-big">{slide.year}</h2><p>Your year in music.</p></>
    case 'minutes': return <><p className="story-eyebrow">You listened for</p><h2 className="story-big">{slide.minutes.toLocaleString()}</h2><p>minutes across {slide.plays.toLocaleString()} plays on {slide.days} different days.</p></>
    case 'busiest-day': return <><p className="story-eyebrow">Your busiest day</p><h2 className="story-big">{shortDate(slide.date)}</h2><p>{formatListening(slide.ms)} of music{slide.song ? ` — mostly “${slide.song.title}”` : ''}.</p>{slide.song && <Cover src={slide.song.cover} className="story-art" />}</>
    case 'clock': return <><p className="story-eyebrow">You are a</p><h2 className="story-big small">{PERSONALITY_COPY[slide.personality].title}</h2><p>{PERSONALITY_COPY[slide.personality].line} Peak hour: {hourLabel(slide.peak)}.</p></>
    case 'artist': return <><p className="story-eyebrow">Your top artist</p><Cover src={slide.artist.cover} className="story-art round" /><h2 className="story-big small">{slide.artist.title}</h2><p>{formatListening(slide.artist.ms)} · {slide.artist.plays} plays</p></>
    case 'top-artists': return <><p className="story-eyebrow">Your top artists</p><StoryList items={slide.artists.map((a) => ({ key: a.key, title: a.title, sub: `${a.plays} plays`, cover: a.cover, round: true }))} /></>
    case 'song': return <><p className="story-eyebrow">Your number one song</p><Cover src={slide.song.cover} className="story-art" /><h2 className="story-big small">{slide.song.title}</h2><p>{slide.song.subtitle} · played {slide.song.plays} times</p></>
    case 'top-songs': return <><p className="story-eyebrow">Your top songs</p><StoryList items={slide.songs.map((s) => ({ key: s.key, title: s.title, sub: s.subtitle, cover: s.cover }))} /></>
    case 'albums': return <><p className="story-eyebrow">Your top albums</p><StoryList items={slide.albums.map((a) => ({ key: a.key, title: a.title, sub: a.subtitle, cover: a.cover }))} /></>
    case 'months': return <><p className="story-eyebrow">Song of each month</p><StoryList items={slide.months.map((m) => ({ key: m.month, title: m.title, sub: `${monthName(m.month)} · ${m.artist}`, cover: m.cover }))} /></>
    case 'discovery': return <><p className="story-eyebrow">You explored</p><h2 className="story-big">{slide.songs.toLocaleString()}</h2><p>different songs by {slide.artists.toLocaleString()} artists.</p></>
    case 'summary': return <><p className="story-eyebrow">{slide.year} in numbers</p><div className="stat-tiles story-tiles"><div><b>{formatListening(slide.summary.totalMs)}</b><span>listened</span></div><div><b>{slide.summary.totalPlays}</b><span>plays</span></div><div><b>{slide.summary.distinctSongs}</b><span>songs</span></div><div><b>{slide.summary.distinctArtists}</b><span>artists</span></div></div><p>Top song: {slide.summary.songs[0]?.title} · Top artist: {slide.summary.artists[0]?.title}</p></>
  }
}

function StoryList({ items }: { items: Array<{ key: string; title: string; sub: string; cover: string; round?: boolean }> }) {
  return (
    <ol className="story-list">
      {items.map((it, i) => (
        <li key={it.key} style={{ animationDelay: `${i * 90}ms` }}><span>{i + 1}</span><Cover src={it.cover} className={`story-thumb${it.round ? ' round' : ''}`} /><div><b>{it.title}</b><i>{it.sub}</i></div></li>
      ))}
    </ol>
  )
}
