'use client'
import { useQuery } from '@tanstack/react-query'
import { useSettingsStore } from '@/stores/settings.store'
import { AriaBrowseTiles } from '@/components/aria/AriaBrowseTiles'
import { SongCard } from '@/components/home/SongCard'
import { CarouselRow } from '@/components/home/CarouselRow'
import { SkeletonCard } from '@/components/home/SkeletonCard'
import { fetchJson } from '@/lib/fetch-json'
import { searchUrl } from '@/lib/api-urls'
import type { Song } from '@/types/music'

const MOODS = [
  { label: 'Happy', emoji: '😊', query: 'happy upbeat songs' },
  { label: 'Romantic', emoji: '❤️', query: 'romantic love songs' },
  { label: 'Devotional', emoji: '🙏', query: 'devotional songs' },
  { label: 'Sad', emoji: '😢', query: 'sad emotional songs' },
  { label: 'Party', emoji: '🎉', query: 'party dance songs' },
  { label: 'Chill', emoji: '😌', query: 'chill relaxing songs' },
  { label: 'Workout', emoji: '💪', query: 'workout motivation songs' },
  { label: 'Folk', emoji: '🎸', query: 'folk traditional songs' },
]

function MoodSection({ mood, language }: { mood: typeof MOODS[0]; language: string }) {
  const { data, isLoading } = useQuery<{ songs: Song[] }>({
    queryKey: ['explore', mood.query, language],
    queryFn: () => fetchJson<{ songs: Song[] }>(searchUrl({ q: `${mood.query} ${language}`, lang: language })),
    staleTime: 5 * 60 * 1000,
  })

  const songs = data?.songs ?? []

  return (
    <section style={{ marginBottom: 40 }}>
      <h2 className="explore-heading" style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
        <span className="explore-emoji" aria-hidden="true">{mood.emoji} </span>{mood.label}
      </h2>
      <CarouselRow style={{ gap: 16, margin: 0, paddingLeft: 0, paddingRight: 0 }}>
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
          : songs.slice(0, 10).map((song, i) => (
              <SongCard key={song.id} song={song} queue={songs} index={i} />
            ))}
      </CarouselRow>
    </section>
  )
}

export default function ExplorePage() {
  const uiMode = useSettingsStore((s) => s.uiMode)
  const language = useSettingsStore((s) => s.language)

  return (
    <div>
      <h1 className="page-title" style={{ fontSize: '1.375rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 24 }}>{uiMode === 'aria' ? 'Browse' : 'Explore'}</h1>
      {uiMode === 'aria' && <AriaBrowseTiles />}
      {uiMode === 'aria' && <h2 className="explore-heading" style={{ margin: '8px 0 14px' }}>Featured for you</h2>}
      {MOODS.map((mood) => (
        <MoodSection key={mood.label} mood={mood} language={language} />
      ))}
    </div>
  )
}
